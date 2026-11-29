import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { registerSocketHandlers, restorePersistedTimers } from './server/socketHandlers.ts';
import { roomStore } from './server/store.ts';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
    : undefined;

  const io = new SocketIOServer(httpServer, {
    maxHttpBufferSize: 2_000_000,
    cors: corsOrigins
      ? {
          origin: corsOrigins,
          methods: ['GET', 'POST'],
        }
      : {
          origin: true,
          methods: ['GET', 'POST'],
        },
  });

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: roomStore.all().length });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = roomStore.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      phase: room.phase,
      playerCount: room.playerOrder.length,
    });
  });

  registerSocketHandlers(io);
  restorePersistedTimers(io);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(indexPath);
      });
    } else {
      // If deployed as standalone API/WebSocket backend without dist/
      app.get('/', (_req, res) => {
        res.json({
          status: 'ok',
          service: 'Producto Imposible Backend API & WebSockets',
          rooms: roomStore.all().length,
        });
      });
    }
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Producto Imposible server listening on http://0.0.0.0:${port}`);
  });

  const gracefulFlush = () => {
    roomStore.flushNow();
    process.exit(0);
  };
  process.on('SIGINT', gracefulFlush);
  process.on('SIGTERM', gracefulFlush);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
