import { existsSync } from 'node:fs';
import { join } from 'node:path';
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

function normalizeOrigin(value) {
  if (!value) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return String(value).trim().replace(/\/+$/, '');
  }
}

/** Logs HTTP request method, stripped path, status code, and latency without secrets. */
function createRequestLogger(logger = console) {
  return (req, res, next) => {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const path = String(req.originalUrl || req.url || '/').split('?')[0];
      const status = res.statusCode;
      if (status < 400 && (path.startsWith('/api/v1/health/') || path.startsWith('/assets/'))) return;
      const durationMs = (Number(process.hrtime.bigint() - startedAt) / 1e6).toFixed(1);
      const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
      logger[level](`[HTTP] ${req.method} ${path} ${status} ${durationMs}ms`);
    });
    next();
  };
}

export function createApplication(db, config) {
  const app = express();
  const server = createServer(app);
  let ready = true;
  const clientOrigin = normalizeOrigin(config.clientOrigin);
  const io = new Server(server, {
    cors: { origin: clientOrigin },
    allowRequest: (req, callback) => {
      const origin = normalizeOrigin(req.headers.origin);
      callback(null, !origin || origin === clientOrigin);
    },
    maxHttpBufferSize: config.socketMaxPayload ?? 16 * 1024
  });
  const auth = createAuth(db, config.jwtSecret);
  const logger = config.logger ?? console;
  const games = new GameService(gameRepository(db), (room, event, payload) => io.to(room).emit(event, payload), config);
  bindRealtime(io, games, auth, { logging: Boolean(config.realtimeLogging), logger });
  app.disable('x-powered-by');
  app.disable('etag');
  if (config.trustProxy) app.set('trust proxy', 1);
  if (config.requestLogging) app.use(createRequestLogger(logger));
  const socketOrigin = clientOrigin?.replace(/^http/, 'ws');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        connectSrc: ["'self'", ...(socketOrigin ? [socketOrigin] : [])],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        upgradeInsecureRequests: null
      }
    }
  }), cors({ origin: clientOrigin, exposedHeaders: ['ETag'] }), express.json({ limit: '512kb' }));
  app.use('/api/v1', createApi({ db, auth, games, io, config, ready: () => ready }));
  app.use('/api', (_req, _res, next) => next(new ApiError(404, 'NOT_FOUND')));
  const index = config.staticDir && join(config.staticDir, 'index.html');
  if (index && existsSync(index)) {
    app.use(express.static(config.staticDir, { index: false }));
    app.get('/{*path}', (req, res, next) => {
      if (req.path.startsWith('/socket.io') || !req.accepts('html') || /\.[^/]+$/.test(req.path)) return next();
      res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: config.staticDir });
    });
  }
  app.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND')));
  app.use(errorHandler);
  return { server, io, auth, games, drain: () => { ready = false; } };
}
