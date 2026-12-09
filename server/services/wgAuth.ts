import { createHmac, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import type { AuthSessionUser, Region } from '../../shared/types.js';
import { getRuntimeConfig, isRegion, REGION_CONFIG } from '../config.js';
import { wgRequest } from './wgClient.js';

export const SESSION_COOKIE = 'portalis_wg_session';
export interface Session extends AuthSessionUser {
  accessToken: string;
}

export function buildLoginRedirectUrl(region: Region, applicationId: string, publicOrigin: string): string {
  const url = new URL('/wot/auth/login/', REGION_CONFIG[region].auth);
  url.search = new URLSearchParams({
    application_id: applicationId,
    redirect_uri: `${publicOrigin}/api/auth/callback?region=${region}`,
  }).toString();
  return url.toString();
}

export async function prolongateSession(region: Region, applicationId: string, accessToken: string) {
  return (
    await wgRequest<{ access_token: string; expires_at: number }>(
      region,
      applicationId,
      '/wot/auth/prolongate/',
      { access_token: accessToken },
      true,
    )
  ).data;
}

export async function logoutSession(region: Region, applicationId: string, accessToken: string) {
  await wgRequest(region, applicationId, '/wot/auth/logout/', { access_token: accessToken }, true);
}

function signature(payload: string): string {
  return createHmac('sha256', getRuntimeConfig().sessionSecret).update(payload).digest('base64url');
}

export function encodeSession(session: Session): string {
  const payload = Buffer.from(JSON.stringify(session)).toString('base64url');
  return `${payload}.${signature(payload)}`;
}

export function decodeSession(value: unknown): Session | null {
  try {
    if (typeof value !== 'string' || value.length > 8192) return null;
    const [payload, sig, ...extra] = value.split('.');
    if (extra.length || !sig) return null;
    const expected = Buffer.from(signature(payload));
    const received = Buffer.from(sig);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Session;
    return isRegion(s.region) &&
      /^\d+$/.test(s.accountId) &&
      typeof s.nickname === 'string' &&
      typeof s.accessToken === 'string' &&
      s.accessToken.length > 0 &&
      Number.isFinite(s.expiresAt) &&
      s.expiresAt > Date.now() / 1000
      ? s
      : null;
  } catch {
    return null;
  }
}

export function cookieOptions(publicOrigin = getRuntimeConfig().publicOrigin): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: publicOrigin.startsWith('https:'),
  };
}

export function setSessionCookie(
  res: Response,
  s: Session,
  publicOrigin = getRuntimeConfig().publicOrigin,
): void {
  res.cookie(SESSION_COOKIE, encodeSession(s), {
    ...cookieOptions(publicOrigin),
    expires: new Date(s.expiresAt * 1000),
  });
}

export function publicSession(s: Session): AuthSessionUser {
  return {
    authenticated: true,
    region: s.region,
    accountId: s.accountId,
    nickname: s.nickname,
    expiresAt: s.expiresAt,
  };
}
