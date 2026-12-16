import { randomUUID } from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { ApiError, avatarChoice, id, nickname, pin, quiz, requireCondition } from './contracts.js';
import { userView } from './auth.js';
import { generateDrafts, regenerateDraft, uploadImage } from './integrations.js';
import { mongoRateLimitStore } from './rate-limit.js';
import { csv, report } from './reports.js';

const pagination = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['createdAt', '-createdAt']).default('-createdAt'),
  search: z.string().max(100).optional(), subject: z.string().max(80).optional(),
  status: z.enum(['ACTIVE', 'ENDED', 'INTERRUPTED']).optional(),
  role: z.enum(['HOST', 'ADMIN']).optional(), isActive: z.enum(['true', 'false']).optional()
});
const reportQuery = pagination.pick({ page: true, limit: true }).extend({
  sort: z.enum(['rank', '-rank', 'score', '-score', 'nickname', '-nickname']).default('rank')
});
const quizQuery = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(['createdAt', '-createdAt', 'updatedAt', '-updatedAt', 'title', '-title']).default('-updatedAt'),
  search: z.string().max(100).optional(), subject: z.string().max(80).optional(),
  visibility: z.enum(['PRIVATE', 'PUBLIC']).optional()
});
const searchRegex = text => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
const summary = { questions: 0, passwordHash: 0 };
const publicSummary = ({ _id, title, description, coverUrl, subject, questionCount }) =>
  ({ id: _id, title, description, coverUrl, subject, questionCount });
const success = (res, data, status = 200) => res.status(status).json({ success: true, data });
const limiter = (limit, windowMs, keyGenerator, store) => rateLimit({
  limit, windowMs, ...(store && { store }), ...(keyGenerator && { keyGenerator }), standardHeaders: 'draft-8', legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Try again later' } })
});
const uploads = size => multer({ storage: multer.memoryStorage(), limits: {
  fileSize: size, files: 1, fields: 12, fieldSize: 8192, parts: 14
} });
const sortOrder = sort => {
  const descending = sort.startsWith('-');
  const field = descending ? sort.slice(1) : sort;
  return { [field]: descending ? -1 : 1, _id: 1 };
};

async function list(collection, query, filter, projection = {}) {
  const { page, limit, sort } = query;
  const [items, total] = await Promise.all([
    collection.find(filter, { projection }).sort(sortOrder(sort))
      .skip((page - 1) * limit).limit(limit).toArray(),
    collection.countDocuments(filter)
  ]);
  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}

export function createApi({ db, games, auth, io, config, ready }) {
  const api = express.Router();
  const quizzes = db.collection('quizzes');
  const records = db.collection('games');
  const users = db.collection('users');
  const authenticate = async (req, _res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    requireCondition(token, 401, 'UNAUTHORIZED');
    req.user = await auth.verify(token);
    next();
  };
  const role = expected => (req, _res, next) => {
    requireCondition(req.user.role === expected, 403, 'FORBIDDEN');
    next();
  };
  const host = [authenticate, role('HOST')];
  const admin = [authenticate, role('ADMIN')];
  const store = scope => config.sharedRateLimits
    ? mongoRateLimitStore(db.collection('rateLimits'), scope) : undefined;
  const loginLimit = limiter(5, 15 * 60000, undefined, store('login'));
  const registerLimit = limiter(3, 60 * 60000, undefined, store('register'));
  const joinLimit = limiter(340, 60000, undefined, store('join'));
  const aiLimit = limiter(10, 60000, req => req.user._id, store('ai'));
  const mediaLimit = limiter(30, 60000, undefined, store('media'));
  const ownQuiz = async (req, value = req.params.id) => {
    const item = await quizzes.findOne({ _id: id.parse(value), ownerId: req.user._id });
    requireCondition(item, 404, 'QUIZ_NOT_FOUND');
    return item;
  };
  const ownGame = async req => {
    const item = await records.findOne({ _id: id.parse(req.params.id), hostId: req.user._id });
    requireCondition(item, 404, 'GAME_NOT_FOUND');
    return item;
  };

  api.get('/health/live', (_req, res) => success(res, { status: 'up' }));
  api.get('/health/ready', async (_req, res) => {
    try {
      requireCondition(ready(), 503, 'NOT_READY');
      await db.command({ ping: 1 }, { timeoutMS: 1000 });
    } catch {
      throw new ApiError(503, 'NOT_READY');
    }
    success(res, { status: 'ready' });
  });

  api.post('/auth/register', registerLimit, async (req, res) => success(res, await auth.register(req.body), 201));
  api.post('/auth/login', loginLimit, async (req, res) => success(res, await auth.login(req.body)));
  api.post('/auth/logout', authenticate, async (req, res) => {
    await auth.logout(req.user.sessionId);
    for (const socket of io.sockets.sockets.values()) {
      if (socket.data.sessionId === req.user.sessionId) socket.disconnect();
    }
    success(res, { loggedOut: true });
  });
  api.get('/auth/me', authenticate, (req, res) => success(res, userView(req.user)));

  async function includePlayStats(items, hostId) {
    if (!items.length) return items;
    const stats = await records.aggregate([
      { $match: { hostId, quizId: { $in: items.map(item => item._id) }, startedAt: { $exists: true } } },
      { $group: { _id: '$quizId', timesPlayed: { $sum: 1 }, lastPlayedAt: { $max: '$startedAt' } } }
    ]).toArray();
    const byQuiz = new Map(stats.map(({ _id, ...playStats }) => [_id, playStats]));
    return items.map(item => ({ ...item, ...(byQuiz.get(item._id) ?? { timesPlayed: 0, lastPlayedAt: null }) }));
  }

  api.get('/quizzes', host, async (req, res) => {
    const q = quizQuery.parse(req.query);
    const filter = {
      ownerId: req.user._id,
      ...(q.visibility && { visibility: q.visibility }),
      ...(q.subject && { subject: q.subject }),
      ...(q.search && { $or: [{ title: searchRegex(q.search) }, { subject: searchRegex(q.search) }] })
    };
    const data = await list(quizzes, q, filter, summary);
    success(res, { ...data, items: await includePlayStats(data.items, req.user._id) });
  });
  api.post('/quizzes', host, async (req, res) => {
    const payload = quiz.parse(req.body);
    const now = new Date();
    const item = { ...payload, _id: randomUUID(), ownerId: req.user._id,
      questionCount: payload.questions.length, revision: 1, timesPlayed: 0,
      createdAt: now, updatedAt: now };
    await quizzes.insertOne(item);
    res.set('ETag', '"1"');
    success(res, item, 201);
  });
  api.get('/quizzes/:id', host, async (req, res) => {
    const item = await ownQuiz(req);
    res.set('ETag', '"' + item.revision + '"');
    const [withPlayStats] = await includePlayStats([item], req.user._id);
    success(res, withPlayStats);
  });
  api.patch('/quizzes/:id', host, async (req, res) => {
    const item = await ownQuiz(req);
    const patch = z.record(z.string(), z.unknown()).parse(req.body);
    requireCondition(Object.keys(patch).every(key => Object.hasOwn(quiz.shape, key)), 400, 'VALIDATION_ERROR');
    const current = req.get('if-match');
    requireCondition(!current || current === '"' + item.revision + '"', 412, 'STALE_REVISION');
    const fields = quiz.parse({ ...item, ...patch });
    const updated = await quizzes.findOneAndUpdate({ _id: item._id, revision: item.revision }, {
      $set: { ...fields, questionCount: fields.questions.length, updatedAt: new Date() }, $inc: { revision: 1 }
    }, { returnDocument: 'after' });
    requireCondition(updated, 412, 'STALE_REVISION');
    res.set('ETag', '"' + updated.revision + '"');
    success(res, updated);
  });
  api.delete('/quizzes/:id', host, async (req, res) => {
    const item = await ownQuiz(req);
    await quizzes.deleteOne({ _id: item._id, ownerId: req.user._id });
    success(res, { deleted: true });
  });
  api.post('/quizzes/:id/duplicate', host, async (req, res) => {
    const source = await quizzes.findOne({ _id: id.parse(req.params.id), $or: [
      { ownerId: req.user._id }, { visibility: 'PUBLIC', moderationStatus: { $nin: ['REMOVED', 'FLAGGED'] } }
    ] });
    requireCondition(source, 404, 'QUIZ_NOT_FOUND');
    const title = quiz.shape.title.optional().parse(req.body?.title) ?? (source.title + ' (copy)').slice(0, 120);
    const data = quiz.parse({ ...source, title, visibility: 'PRIVATE' });
    const copy = { ...data, _id: randomUUID(), ownerId: req.user._id,
      questionCount: data.questions.length, revision: 1, timesPlayed: 0,
      createdAt: new Date(), updatedAt: new Date() };
    await quizzes.insertOne(copy);
    success(res, copy, 201);
  });
  const publicFilter = { visibility: 'PUBLIC', moderationStatus: { $nin: ['REMOVED', 'FLAGGED'] } };
  api.get('/library', host, async (req, res) => {
    const q = quizQuery.parse(req.query);
    const data = await list(quizzes, q, { ...publicFilter,
      ...(q.subject && { subject: q.subject }),
      ...(q.search && { $or: [{ title: searchRegex(q.search) }, { subject: searchRegex(q.search) }] }) }, summary);
    success(res, { ...data, items: data.items.map(publicSummary) });
  });
  api.get('/library/:id', host, async (req, res) => {
    const item = await quizzes.findOne({ _id: id.parse(req.params.id), ...publicFilter }, { projection: summary });
    requireCondition(item, 404, 'QUIZ_NOT_FOUND');
    success(res, publicSummary(item));
  });

  api.post('/uploads/images', host, mediaLimit, uploads(5 * 1024 * 1024).single('image'),
    async (req, res) => success(res, await uploadImage(req.file, config.mediaConfigured), 201));
  api.post('/ai/generate', host, aiLimit, uploads(10 * 1024 * 1024).single('pdf'),
    async (req, res) => success(res, await generateDrafts(db, req.user._id, req.body ?? {}, req.file, config)));
  api.get('/ai/jobs', host, async (req, res) => {
    const query = pagination.pick({ page: true, limit: true, sort: true }).parse(req.query);
    success(res, await list(db.collection('aijobs'), query, { hostId: req.user._id },
      { sourceText: 0, draftQuestions: 0 }));
  });
  api.get('/ai/jobs/:id', host, async (req, res) => {
    const job = await db.collection('aijobs').findOne({ _id: id.parse(req.params.id), hostId: req.user._id }, { projection: { sourceText: 0 } });
    requireCondition(job, 404, 'AI_JOB_NOT_FOUND');
    success(res, job);
  });
  api.post('/ai/jobs/:id/regenerate', host, aiLimit, async (req, res) =>
    success(res, await regenerateDraft(db, req.user._id, req.params.id, req.body ?? {}, config)));

  api.post('/games', host, async (req, res) => {
    const { quizId, projectorOnly } = z.object({
      quizId: id,
      projectorOnly: z.boolean().optional()
    }).parse(req.body ?? {});
    const item = await ownQuiz(req, quizId);
    const key = z.string().min(1).max(128).optional().parse(req.get('idempotency-key'));
    success(res, await games.launch(item, req.user._id, key, { projectorOnly }), 201);
  });
  api.post('/games/:pin/join', joinLimit, async (req, res) => {
    const game = games.byPin(pin.parse(req.params.pin));
    success(res, await game.join(nickname.parse(req.body?.nickname), avatarChoice.parse(req.body?.avatar)), 201);
  });
  api.get('/games', host, async (req, res) => {
    const q = pagination.parse(req.query);
    success(res, await list(records, q, { hostId: req.user._id, ...(q.status && { status: q.status }),
      ...(q.search && { title: searchRegex(q.search) }) }, { quizSnapshot: 0 }));
  });
  api.get('/games/:id', host, async (req, res) => {
    const { quizSnapshot, ...game } = await ownGame(req);
    success(res, game);
  });
  api.get('/games/:id/report', host, async (req, res) => {
    const page = Object.keys(req.query).length ? reportQuery.parse(req.query) : undefined;
    success(res, await report(db, await ownGame(req), page));
  });
  api.get('/games/:id/report.csv', host, async (req, res) => {
    const game = await ownGame(req);
    res.attachment('quizblitz-' + game._id + '.csv').type('text/csv').send(csv(await report(db, game)));
  });

  api.get('/admin/users', admin, async (req, res) => {
    const q = pagination.parse(req.query);
    const data = await list(users, q, { ...(q.role && { role: q.role }),
      ...(q.isActive && { isActive: q.isActive === 'true' }),
      ...(q.search && { $or: [{ name: searchRegex(q.search) }, { email: searchRegex(q.search) }] }) }, summary);
    success(res, { ...data, items: data.items.map(userView) });
  });
  api.patch('/admin/users/:id', admin, async (req, res) => {
    const userId = id.parse(req.params.id);
    requireCondition(userId !== req.user._id, 409, 'CANNOT_MODIFY_SELF');
    const patch = z.strictObject({ isActive: z.boolean().optional(), role: z.enum(['HOST', 'ADMIN']).optional() })
      .refine(value => Object.keys(value).length > 0).parse(req.body);
    const updated = await users.findOneAndUpdate({ _id: userId }, { $set: patch }, { returnDocument: 'after' });
    requireCondition(updated, 404, 'USER_NOT_FOUND');
    if (patch.isActive === false || patch.role !== undefined) {
      await auth.revokeUser(userId);
      for (const socket of io.sockets.sockets.values()) {
        if (socket.data.userId === userId) socket.disconnect();
      }
    }
    success(res, userView(updated));
  });
  api.get('/admin/moderation', admin, async (req, res) => {
    const q = pagination.parse(req.query);
    success(res, await list(quizzes, q, { visibility: 'PUBLIC',
      ...(q.search && { title: searchRegex(q.search) }) }, summary));
  });
  api.patch('/admin/quizzes/:id/moderation', admin, async (req, res) => {
    const { status, reason } = z.object({ status: z.enum(['APPROVED', 'FLAGGED', 'REMOVED']),
      reason: z.string().max(500).optional() }).parse(req.body);
    const item = await quizzes.findOneAndUpdate({ _id: id.parse(req.params.id), visibility: 'PUBLIC' },
      { $set: { moderationStatus: status, moderationReason: reason ?? '' } },
      { projection: summary, returnDocument: 'after' });
    requireCondition(item, 404, 'QUIZ_NOT_FOUND');
    success(res, item);
  });
  api.get('/admin/metrics', admin, (_req, res) => {
    const liveGames = games.games.size;
    const playersOnline = [...games.games.values()].reduce((sum, game) => sum +
      [...game.players.values()].filter(p => !p.kicked && p.sockets.size).length, 0);
    success(res, { liveGames, playersOnline, asOf: new Date().toISOString() });
  });

  return api;
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof z.ZodError) return res.status(400).json({
    success: false, error: { code: 'VALIDATION_ERROR', message: 'Check the request fields',
      details: error.issues.map(({ path, message }) => ({ path, message })) }
  });
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    return res.status(tooLarge ? 413 : 400).json({
      success: false, error: { code: tooLarge ? 'FILE_TOO_LARGE' : 'INVALID_UPLOAD', message: 'Check the uploaded file' }
    });
  }
  const status = error instanceof ApiError ? error.status : [400, 413, 415].includes(error.status) ? error.status : 500;
  if (status === 500) console.error(error);
  const code = error instanceof ApiError ? error.code : status === 500 ? 'SERVER_ERROR' : 'INVALID_REQUEST';
  res.status(status).json({ success: false, error: {
    code, message: error instanceof ApiError ? error.message : code,
    ...(error instanceof ApiError && error.details !== undefined && { details: error.details })
  } });
}
