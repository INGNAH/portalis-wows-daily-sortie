import express from 'express';
import cookieParser from 'cookie-parser';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { apiRouter } from './routes/api.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }), cookieParser());
  app.use('/api', apiRouter);
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: '接口不存在' });
  });

  if (process.env.NODE_ENV === 'production' && !process.env.VERCEL && existsSync(resolve('dist/index.html'))) {
    app.use(express.static(resolve('dist')));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(resolve('dist/index.html'));
    });
  }

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const badJson = error instanceof SyntaxError;
    res.status(badJson ? 400 : 502).json({
      error: badJson ? '请求 JSON 无效' : '服务暂时不可用，请稍后重试',
      code: badJson ? 'INVALID_JSON' : 'UPSTREAM_ERROR',
    });
  });

  return app;
}
