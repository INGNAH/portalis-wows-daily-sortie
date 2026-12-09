import { Router, type Request, type Response } from 'express';
import { getRuntimeConfig, isCloudRuntime, isRegion, saveLocalAppId } from '../config.js';
import {
  buildLoginRedirectUrl,
  cookieOptions,
  decodeSession,
  logoutSession,
  prolongateSession,
  publicSession,
  SESSION_COOKIE,
  setSessionCookie,
  type Session,
} from '../services/wgAuth.js';
import { fetchUserPort } from '../services/portService.js';

export const apiRouter = Router();

apiRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Protect configuration and session mutations from cross-site requests.
apiRouter.use((req, res, next) => {
  const origin = req.get('origin');
  if (req.method === 'POST' && origin && origin !== getRuntimeConfig(req).publicOrigin) {
    res.status(403).json({ error: '来源不被允许' });
    return;
  }
  next();
});

function session(req: Request, res: Response): Session | null {
  const s = decodeSession(req.cookies?.[SESSION_COOKIE]);
  if (!s) res.status(401).json({ error: '请先登录 Wargaming', code: 'UNAUTHENTICATED' });
  return s;
}

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true });
});

apiRouter.get('/config', (req, res) => {
  res.json(getRuntimeConfig(req).dto);
});

apiRouter.post('/config/app-id', (req, res) => {
  if (isCloudRuntime()) {
    res.status(403).json({ error: '云端部署请在 Vercel 项目的 Environment Variables 中配置 WG_APPLICATION_ID' });
    return;
  }
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
    res.status(403).json({ error: '仅允许本机配置' });
    return;
  }
  const id = req.body?.applicationId;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9]{16,64}$/.test(id)) {
    res.status(400).json({ error: 'applicationId 须为 16–64 位字母数字' });
    return;
  }
  saveLocalAppId(id);
  res.json(getRuntimeConfig(req).dto);
});

apiRouter.get('/auth/login', (req, res) => {
  const c = getRuntimeConfig(req);
  if (!c.applicationId) {
    res.status(400).json({ error: '请先配置 Application ID' });
    return;
  }
  const region = req.query.region ?? c.defaultRegion;
  if (!isRegion(region)) {
    res.status(400).json({ error: '无效服务器区域' });
    return;
  }
  res.redirect(buildLoginRedirectUrl(region, c.applicationId, c.publicOrigin));
});

apiRouter.get('/auth/callback', (req, res) => {
  const c = getRuntimeConfig(req);
  const q = req.query;
  const expires = Number(q.expires_at);
  res.set('Referrer-Policy', 'no-referrer');
  if (
    q.status !== 'ok' ||
    !isRegion(q.region) ||
    typeof q.access_token !== 'string' ||
    !q.access_token ||
    q.access_token.length > 2048 ||
    typeof q.account_id !== 'string' ||
    !/^\d+$/.test(q.account_id) ||
    typeof q.nickname !== 'string' ||
    !q.nickname ||
    q.nickname.length > 200 ||
    !Number.isFinite(expires) ||
    expires <= Date.now() / 1000
  ) {
    res.redirect(`${c.publicOrigin}/?authError=invalid_callback`);
    return;
  }
  setSessionCookie(
    res,
    {
      authenticated: true,
      region: q.region,
      accountId: q.account_id,
      nickname: q.nickname,
      expiresAt: expires,
      accessToken: q.access_token,
    },
    c.publicOrigin,
  );
  res.redirect(`${c.publicOrigin}/`);
});

apiRouter.get('/auth/me', (req, res) => {
  const s = decodeSession(req.cookies?.[SESSION_COOKIE]);
  res.json(s ? publicSession(s) : { authenticated: false });
});

apiRouter.post('/auth/prolongate', async (req, res) => {
  const s = session(req, res);
  if (!s) return;
  const c = getRuntimeConfig(req);
  const result = await prolongateSession(s.region, c.applicationId, s.accessToken);
  if (!result.access_token || !Number.isFinite(result.expires_at) || result.expires_at <= Date.now() / 1000) {
    throw new Error('WG 返回无效续期数据');
  }
  const updated = { ...s, accessToken: result.access_token, expiresAt: result.expires_at };
  setSessionCookie(res, updated, c.publicOrigin);
  res.json(publicSession(updated));
});

apiRouter.post('/auth/logout', async (req, res) => {
  const c = getRuntimeConfig(req);
  const s = decodeSession(req.cookies?.[SESSION_COOKIE]);
  res.clearCookie(SESSION_COOKIE, cookieOptions(c.publicOrigin));
  if (s) await logoutSession(s.region, c.applicationId, s.accessToken);
  res.json({ authenticated: false });
});

apiRouter.get('/port', async (req, res) => {
  const s = session(req, res);
  if (s) {
    const c = getRuntimeConfig(req);
    res.json(await fetchUserPort(s.region, c.applicationId, s.accountId, s.accessToken, s.nickname));
  }
});

export function isAllowedImageUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      (!u.port || u.port === '443') &&
      ['wargaming.net', 'worldofwarships.asia', 'worldofwarships.eu', 'worldofwarships.com', 'wgcdn.co'].some(
        (host) => u.hostname === host || u.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
}

apiRouter.get('/ship-image', async (req, res) => {
  const value = req.query.url;
  if (typeof value !== 'string' || !isAllowedImageUrl(value)) {
    res.status(400).json({ error: '图片地址不被允许' });
    return;
  }
  const upstream = await fetch(value, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  const contentType = upstream.headers.get('content-type')?.split(';')[0] ?? '';
  if (!upstream.ok || !['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'].includes(contentType)) {
    res.status(502).json({ error: '上游图片不可用' });
    return;
  }
  const limit = 10 * 1024 * 1024;
  if (Number(upstream.headers.get('content-length')) > limit) {
    await upstream.body?.cancel();
    res.status(413).end();
    return;
  }
  const reader = upstream.body?.getReader();
  if (!reader) {
    res.status(502).end();
    return;
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      res.status(413).end();
      return;
    }
    chunks.push(chunk.value);
  }
  res
    .set({
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=604800, immutable',
      'X-Content-Type-Options': 'nosniff',
    })
    .send(Buffer.concat(chunks));
});
