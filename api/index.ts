import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/app.js';

const app = createApp();

export function restoreOriginalApiUrl(rawUrl?: string): string {
  if (!rawUrl) return '/api';
  const parsed = new URL(rawUrl, 'http://localhost');
  const rewrittenPath = parsed.searchParams.get('__path');
  if (rewrittenPath !== null) {
    parsed.searchParams.delete('__path');
    const qs = parsed.searchParams.toString();
    const cleanPath = rewrittenPath.replace(/^\/+/, '');
    return `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
  }
  if (parsed.pathname === '/api' || parsed.pathname.startsWith('/api/')) {
    return `${parsed.pathname}${parsed.search}`;
  }
  return `/api${parsed.pathname.startsWith('/') ? '' : '/'}${parsed.pathname}${parsed.search}`;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  req.url = restoreOriginalApiUrl(req.url);
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
