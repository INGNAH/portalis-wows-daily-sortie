import { describe, it, expect, vi, afterEach } from 'vitest';
vi.mock('../server/config', async () => {
  const real = await vi.importActual<typeof import('../server/config')>('../server/config');
  return {
    ...real,
    getRuntimeConfig: () => ({ sessionSecret: 'unit-test-secret', publicOrigin: 'https://example.test' }),
  };
});
import { encodeSession, decodeSession, publicSession, buildLoginRedirectUrl, type Session } from '../server/services/wgAuth';
import { isAllowedImageUrl } from '../server/routes/api';
import { resolveRequestOrigin } from '../server/config';
import { restoreOriginalApiUrl } from '../api/index';

describe('proxy security boundaries', () => {
  afterEach(() => {
    delete process.env.VERCEL;
    delete process.env.PUBLIC_ORIGIN;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  });

  it('rejects tampered and expired sessions and strips tokens from DTOs', () => {
    const s: Session = {
      authenticated: true,
      region: 'asia',
      accountId: '123',
      nickname: '水手',
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      accessToken: 'private-token',
    };
    const signed = encodeSession(s);
    expect(decodeSession(signed)).toEqual(s);
    expect(decodeSession(signed + 'x')).toBeNull();
    expect(decodeSession(encodeSession({ ...s, expiresAt: 1 }))).toBeNull();
    expect(publicSession(s)).not.toHaveProperty('accessToken');
  });

  it('constructs region-specific callback URL', () => {
    const url = new URL(buildLoginRedirectUrl('na', 'id', 'https://example.test'));
    expect(url.origin).toBe('https://api.worldoftanks.com');
    expect(url.searchParams.get('redirect_uri')).toBe('https://example.test/api/auth/callback?region=na');
  });

  it('rejects lookalikes, credentials, insecure schemes and custom ports', () => {
    expect(isAllowedImageUrl('https://cdn.wargaming.net/a.png')).toBe(true);
    for (const url of [
      'http://cdn.wargaming.net/a.png',
      'https://wargaming.net.evil.test/a.png',
      'https://evilwargaming.net/a.png',
      'https://user@cdn.wargaming.net/a.png',
      'https://cdn.wargaming.net:444/a.png',
      'https://127.0.0.1/a.png',
    ]) {
      expect(isAllowedImageUrl(url)).toBe(false);
    }
  });

  it('restores Vercel rewritten API paths and query params safely', () => {
    expect(restoreOriginalApiUrl('/api/index?__path=config')).toBe('/api/config');
    expect(restoreOriginalApiUrl('/api/index?__path=auth/callback&region=asia&status=ok')).toBe(
      '/api/auth/callback?region=asia&status=ok',
    );
    expect(restoreOriginalApiUrl('/api/port')).toBe('/api/port');
    expect(restoreOriginalApiUrl('/port?foo=1')).toBe('/api/port?foo=1');
    expect(restoreOriginalApiUrl(undefined)).toBe('/api');
  });

  it('resolves HTTPS origin dynamically on Vercel and ignores malformed forwarded hosts', () => {
    process.env.VERCEL = '1';
    const fakeReq = (headers: Record<string, string>) => ({
      get: (name: string) => headers[name.toLowerCase()],
    });
    expect(
      resolveRequestOrigin(fakeReq({ 'x-forwarded-host': 'portalis.vercel.app', 'x-forwarded-proto': 'https' })),
    ).toBe('https://portalis.vercel.app');
    expect(
      resolveRequestOrigin(fakeReq({ 'x-forwarded-host': 'bad host/inject', 'x-forwarded-proto': 'https' })),
    ).toBe('http://localhost:5173');
  });
});
