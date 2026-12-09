import { createApp } from './app.js';
import { getRuntimeConfig } from './config.js';

export const app = createApp();
const config = getRuntimeConfig();

const server = app.listen(config.port, () => {
  console.log(`Portalis API listening on ${config.port}`);
});

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(`API 启动失败: ${error.code ?? 'UNKNOWN'}`);
  process.exitCode = 1;
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  });
}
