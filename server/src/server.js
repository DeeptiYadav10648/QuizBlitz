import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { MongoClient } from 'mongodb';
import { z } from 'zod';
import { createApplication } from './app.js';
import { initializeStorage } from './storage.js';

const behindCloudProxy = Boolean(
  process.env.RENDER ||
  process.env.RAILWAY_ENVIRONMENT ||
  process.env.KOYEB_PUBLIC_DOMAIN ||
  process.env.FLY_APP_NAME
);
const resolvedClientUrl =
  process.env.CLIENT_URL?.trim() ||
  process.env.RENDER_EXTERNAL_URL?.trim() ||
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim()}` : undefined) ||
  (process.env.KOYEB_PUBLIC_DOMAIN ? `https://${process.env.KOYEB_PUBLIC_DOMAIN.trim()}` : undefined);

const env = z.object({
  HOST: z.string().min(1).default('0.0.0.0'),
  SOCKET_MAX_PAYLOAD_BYTES: z.coerce.number().int().min(16 * 1024).max(1024 * 1024).default(16 * 1024),
  STATIC_DIR: z.string().min(1).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.url().default('http://localhost:5173'),
  MONGO_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
  MONGO_DB: z.string().min(1).default('quizblitz'),
  JWT_SECRET: z.string().min(32),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  AI_BASE_URL: z.url().default('https://api.openai.com/v1'),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_FALLBACK_MODEL: z.string().optional(),
  CLOUDINARY_URL: z.string().optional(),
  ANSWER_GRACE_MS: z.coerce.number().int().min(0).max(2000).default(500),
  MAX_PLAYERS_PER_GAME: z.coerce.number().int().min(1).max(300).default(300),
  PROJECTOR_ONLY_QUESTIONS: z.enum(['true', 'false']).default('true'),
  BLOCKED_NICKNAMES: z.string().default(''),
  TRUST_PROXY: z.enum(['true', 'false']).optional(),
  LOG_REQUESTS: z.enum(['true', 'false']).default('true')
}).safeParse({
  ...process.env,
  ...(resolvedClientUrl ? { CLIENT_URL: resolvedClientUrl } : {})
});
if (!env.success) throw new Error('Invalid environment variables: ' + env.error.issues.map(issue => issue.path[0]).join(', '));
const settings = env.data;
const mongo = new MongoClient(settings.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
try {
  await mongo.connect();
  const db = mongo.db(settings.MONGO_DB);
  await initializeStorage(db);
  console.info(`[BOOT] MongoDB connected (db=${settings.MONGO_DB})`);
  const trustProxy = settings.TRUST_PROXY ? settings.TRUST_PROXY === 'true' : behindCloudProxy;
  const clientOrigin = new URL(settings.CLIENT_URL).origin;
  const { server, io, auth, drain } = createApplication(db, {
    staticDir: settings.STATIC_DIR ? resolve(settings.STATIC_DIR) :
      fileURLToPath(new URL('../../client/dist/', import.meta.url)),
    socketMaxPayload: settings.SOCKET_MAX_PAYLOAD_BYTES,
    clientOrigin,
    jwtSecret: settings.JWT_SECRET,
    graceMs: settings.ANSWER_GRACE_MS,
    maxPlayers: settings.MAX_PLAYERS_PER_GAME,
    projectorOnly: settings.PROJECTOR_ONLY_QUESTIONS === 'true',
    blockedNames: settings.BLOCKED_NICKNAMES.split(',').map(name => name.trim().toLowerCase()).filter(Boolean),
    sharedRateLimits: true,
    trustProxy,
    requestLogging: settings.LOG_REQUESTS === 'true',
    realtimeLogging: settings.LOG_REQUESTS === 'true',
    aiBaseUrl: settings.AI_BASE_URL.replace(/\/+$/, ''),
    aiKey: settings.AI_API_KEY,
    aiModel: settings.AI_MODEL,
    aiFallbackModel: settings.AI_FALLBACK_MODEL,
    mediaConfigured: Boolean(settings.CLOUDINARY_URL)
  });
  const adminBootstrap = await auth.bootstrap(settings.ADMIN_EMAIL, settings.ADMIN_PASSWORD);
  console.info(`[BOOT] Admin bootstrap: ${adminBootstrap}`);
  console.info(`[BOOT] Config: origin=${clientOrigin} trustProxy=${trustProxy} projectorOnly=${settings.PROJECTOR_ONLY_QUESTIONS} ai=${settings.AI_API_KEY ? 'configured' : 'missing'} cloudinary=${settings.CLOUDINARY_URL ? 'configured' : 'missing'}`);
  server.listen(settings.PORT, settings.HOST, () => console.info('QuizBlitz backend listening on port', settings.PORT));
  const stop = async () => {
    console.info('[SHUTDOWN] Draining QuizBlitz backend');
    drain();
    await io.close();
    await mongo.close();
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch (error) {
  await mongo.close();
  throw error;
}
