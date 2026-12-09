import { createServer } from 'node:http';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { createApi, errorHandler } from './api.js';
import { createAuth } from './auth.js';
import { ApiError } from './contracts.js';
import { GameService } from './game.js';
import { bindRealtime } from './realtime.js';
import { gameRepository } from './storage.js';

export function createApplication(db, config) {
  const app = express();
  const server = createServer(app);
  let ready = true;
  const io = new Server(server, {
    cors: { origin: config.clientOrigin },
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      callback(null, !origin || origin === config.clientOrigin);
    },
    maxHttpBufferSize: 16 * 1024
  });
  const auth = createAuth(db, config.jwtSecret);
  const games = new GameService(gameRepository(db), (room, event, payload) => io.to(room).emit(event, payload), config);
  bindRealtime(io, games, auth);
  app.disable('x-powered-by');
  app.disable('etag');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(helmet(), cors({ origin: config.clientOrigin, exposedHeaders: ['ETag'] }), express.json({ limit: '512kb' }));
  app.use('/api/v1', createApi({ db, auth, games, io, config, ready: () => ready }));
  app.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND')));
  app.use(errorHandler);
  return { server, io, auth, games, drain: () => { ready = false; } };
}
