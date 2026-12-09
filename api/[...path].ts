import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/app';

const app = createApp();

export function normalizeApiUrl(url?: string): string {
  if (!url) return '/api';
  if (url === '/api' || url.startsWith('/api/') || url.startsWith('/api?')) return url;
  return url.startsWith('/') ? `/api${url}` : `/api/${url}`;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  req.url = normalizeApiUrl(req.url);
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
