import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiConfigResponse, ApiPortResponse, AuthSessionUser } from '@shared/types';
import { createDemoPortShips } from '@/data/demoPort';

async function request<T>(path: string, body?: unknown, timeoutMs = 45000): Promise<T> {
  const response = await fetch(path, { credentials: 'same-origin', signal: AbortSignal.timeout(timeoutMs), ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '港口连接暂时不可用');
  return data as T;
}
export function usePortData() {
  const [demoShips] = useState(createDemoPortShips);
  const [config, setConfig] = useState<ApiConfigResponse | null>(null);
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [port, setPort] = useState<ApiPortResponse | null>(null);
  const [mode, setMode] = useState<'demo' | 'wargaming'>('demo');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const syncPort = useCallback(async () => {
    const run = ++generation.current;
    setLoading(true); setError('');
    try { const data = await request<ApiPortResponse>('/api/port'); if (run === generation.current) { setPort(data); setMode('wargaming'); } return true; }
    catch (e) { if (run === generation.current) setError(e instanceof Error && e.name === 'TimeoutError' ? '港口同步超时，请点刷新再试一次' : e instanceof Error ? e.message : '同步失败，可继续体验演示港口'); return false; }
    finally { if (run === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    let alive = true;
    const url = new URL(location.href); const authError = url.searchParams.get('authError');
    if (authError) { setError(authError); url.searchParams.delete('authError'); history.replaceState(null, '', url); }
    void Promise.allSettled([request<ApiConfigResponse>('/api/config'), request<AuthSessionUser>('/api/auth/me')]).then(([c, u]) => {
      if (!alive) return;
      if (c.status === 'fulfilled') setConfig(c.value);
      if (u.status === 'fulfilled') { setUser(u.value); if (u.value.authenticated) void syncPort(); }
    });
    return () => { alive = false; generation.current++; };
  }, [syncPort]);
  const useDemo = () => { generation.current++; setLoading(false); setMode('demo'); };
  const saveLocalAppId = async (appId: string) => { await request('/api/config/app-id', { applicationId: appId.trim() }); setConfig(await request<ApiConfigResponse>('/api/config')); };
  const prolongate = async () => { await request('/api/auth/prolongate', {}); setUser(await request<AuthSessionUser>('/api/auth/me')); };
  const logout = async () => { await request('/api/auth/logout', {}); setUser(null); setPort(null); useDemo(); };
  return { config, user, mode, loading, error, setError, ships: mode === 'wargaming' && port ? port.ships : demoShips, accountKey: mode === 'wargaming' && port ? `${port.region}:${port.accountId}` : 'demo', accountLabel: mode === 'wargaming' && port ? `${port.region.toUpperCase()} · ${port.nickname}` : '演示港口', syncPort, useDemo, saveLocalAppId, prolongate, logout };
}

