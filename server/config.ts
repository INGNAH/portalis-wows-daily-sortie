import 'dotenv/config';
import { existsSync, readFileSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import type { Region, ApiConfigResponse } from '../shared/types.js';

export const REGION_CONFIG = {
  asia: { auth: 'https://api.worldoftanks.asia', api: 'https://api.worldofwarships.asia' },
  eu: { auth: 'https://api.worldoftanks.eu', api: 'https://api.worldofwarships.eu' },
  na: { auth: 'https://api.worldoftanks.com', api: 'https://api.worldofwarships.com' },
} satisfies Record<Region, { auth: string; api: string }>;

export const isRegion = (s: unknown): s is Region => s === 'asia' || s === 'eu' || s === 'na';
export const isCloudRuntime = () => Boolean(process.env.VERCEL);

const file = resolve('server/local-config.json');
type Local = { applicationId?: string; sessionSecret?: string };

function readLocal(): Local {
  if (isCloudRuntime() || !existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) as Local;
  } catch {
    return {};
  }
}

function writeLocal(value: Local) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
  renameSync(tmp, file);
}

export function maskAppId(appId: string): string {
  return `${appId.slice(0, 4)}${'•'.repeat(8)}${appId.slice(-4)}`;
}

export function saveLocalAppId(appId: string): void {
  if (isCloudRuntime()) throw new Error('云端部署请在 Vercel 项目的 Environment Variables 中配置 WG_APPLICATION_ID');
  if (!/^[a-zA-Z0-9]{16,64}$/.test(appId)) throw new Error('applicationId 须为 16–64 位字母数字');
  writeLocal({ ...readLocal(), applicationId: appId });
}

type HeaderGetter = { get(name: string): string | string[] | undefined };

export function resolveRequestOrigin(req?: HeaderGetter): string {
  if (process.env.PUBLIC_ORIGIN) {
    return new URL(process.env.PUBLIC_ORIGIN).origin;
  }
  if (req && isCloudRuntime()) {
    const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
    const rawHost = (pick(req.get('x-forwarded-host')) || pick(req.get('host'))).split(',')[0].trim();
    const rawProto = (pick(req.get('x-forwarded-proto')) || 'https').split(',')[0].trim();
    const proto = rawProto === 'http' ? 'http' : 'https';
    if (rawHost && /^[a-zA-Z0-9.-]+(?::\d+)?$/.test(rawHost)) {
      return `${proto}://${rawHost}`;
    }
  }
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost && /^[a-zA-Z0-9.-]+(?::\d+)?$/.test(vercelHost)) {
    return `https://${vercelHost}`;
  }
  return 'http://localhost:5173';
}

export function getRuntimeConfig(req?: HeaderGetter) {
  const local = readLocal();
  const applicationId = process.env.WG_APPLICATION_ID || process.env.APPLICATION_ID || local.applicationId || '';
  let sessionSecret = process.env.SESSION_SECRET || local.sessionSecret || '';

  if (!sessionSecret) {
    if (isCloudRuntime()) {
      // Deterministic domain-separated fallback so multi-instance Serverless cold starts verify cookies
      // even before the user sets an explicit SESSION_SECRET in Vercel Environment Variables.
      const seed = applicationId || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || 'portalis-cloud';
      sessionSecret = createHash('sha256').update(`portalis:session:v1:${seed}`).digest('hex');
    } else {
      sessionSecret = randomBytes(48).toString('hex');
      try {
        writeLocal({ ...local, sessionSecret });
      } catch {
        // Fallback to in-memory secret if local disk is read-only
      }
    }
  }

  const publicOrigin = resolveRequestOrigin(req);
  const dto: ApiConfigResponse = {
    hasAppId: !!applicationId,
    appIdSource: process.env.WG_APPLICATION_ID || process.env.APPLICATION_ID
      ? 'env'
      : local.applicationId
        ? 'local'
        : 'none',
    maskedAppId: applicationId ? maskAppId(applicationId) : null,
    defaultRegion: isRegion(process.env.DEFAULT_REGION) ? process.env.DEFAULT_REGION : 'asia',
    publicOrigin,
    supportedRegions: ['asia', 'eu', 'na'],
  };

  return {
    ...dto,
    applicationId,
    sessionSecret,
    port: Number(process.env.PORT) || 3001,
    dto,
  };
}
