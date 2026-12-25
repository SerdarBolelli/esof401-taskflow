import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createApp } from './src/server/app.ts';
import { writeLog } from './src/server/logger.ts';

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

let activePort: number | null = PORT;

async function startServer() {
  const { app } = createApp({
    getActivePort: () => activePort,
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  server.listen(PORT, '0.0.0.0', () => {
    const addr = server.address();
    if (addr && typeof addr === 'object') {
      activePort = addr.port;
    }
    writeLog('info', `TaskFlow server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`, {
      route: '/startup',
      status_code: 200,
    });
  });
}

startServer().catch((err: unknown) => {
  writeLog('error', `Fatal startup error: ${err instanceof Error ? err.message : 'Unknown error'}`, {
    route: '/startup',
    status_code: 500,
  });
  process.exit(1);
});
