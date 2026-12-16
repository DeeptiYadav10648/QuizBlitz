import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { ApiError, requireCondition } from './contracts.js';

export const email = z.string().trim().toLowerCase().pipe(z.email());
export const password = z.string().min(8).refine(value => Buffer.byteLength(value) <= 72);
export const credentials = z.object({ email, password });
export const registration = credentials.extend({ password: password.regex(/[A-Z]/, 'Include an uppercase letter').regex(/[a-z]/, 'Include a lowercase letter').regex(/[0-9]/, 'Include a number').regex(/[^A-Za-z0-9\s]/, 'Include a special character'), name: z.string().trim().min(1).max(80) });

export function userView({ _id, name, email, role, isActive }) {
  return { id: _id, name, email, role, isActive };
}

export function createAuth(db, secret) {
  const users = db.collection('users');
  const sessions = db.collection('sessions');
  const dummyHash = bcrypt.hash('quizblitz-invalid-password', 12);
  const options = { issuer: 'quizblitz', audience: 'quizblitz-api' };
  async function issue(user) {
    const sessionId = randomUUID();
    await sessions.insertOne({ _id: sessionId, userId: user._id, expiresAt: new Date(Date.now() + 8 * 3600 * 1000) });
    return { user: userView(user), accessToken: jwt.sign({ sid: sessionId }, secret,
      { ...options, subject: user._id, expiresIn: '8h', algorithm: 'HS256' }) };
  }

  async function verify(token) {
    let payload;
    try {
      payload = jwt.verify(token, secret, { ...options, algorithms: ['HS256'] });
    } catch {
      throw new ApiError(401, 'UNAUTHORIZED');
    }
    const session = await sessions.findOne({ _id: payload.sid, userId: payload.sub, expiresAt: { $gt: new Date() } });
    requireCondition(session, 401, 'UNAUTHORIZED');
    const user = await users.findOne({ _id: payload.sub, isActive: true }, { projection: { passwordHash: 0 } });
    requireCondition(user, 401, 'UNAUTHORIZED');
    return { ...user, sessionId: session._id };
  }

  return {
    verify,
    async register(input) {
      const { email, name, password } = registration.parse(input);
      const user = { _id: randomUUID(), email, name, passwordHash: await bcrypt.hash(password, 12),
        isActive: true, role: 'HOST', createdAt: new Date() };
      try { await users.insertOne(user); }
      catch (error) {
        if (error.code === 11000) throw new ApiError(409, 'EMAIL_TAKEN');
        throw error;
      }
      return issue(user);
    },
    async login(input) {
      const { email, password } = credentials.parse(input);
      const user = await users.findOne({ email });
      const matched = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash);
      requireCondition(matched && user?.isActive, 401, 'UNAUTHORIZED');
      return issue(user);
    },
    logout: sessionId => sessions.deleteOne({ _id: sessionId }),
    revokeUser: userId => sessions.deleteMany({ userId }),
    async bootstrap(adminEmail, adminPassword) {
      if (!adminEmail && !adminPassword) return 'skipped';
      const data = credentials.parse({ email: adminEmail, password: adminPassword });
      const existing = await users.findOne({ email: data.email });
      if (existing) {
        requireCondition(existing.role === 'ADMIN', 409, 'ADMIN_EMAIL_IN_USE');
        return 'existing';
      }
      await users.insertOne({ _id: randomUUID(), email: data.email, name: 'QuizBlitz Admin',
        passwordHash: await bcrypt.hash(data.password, 12), isActive: true, role: 'ADMIN', createdAt: new Date() });
      return 'created';
    }
  };
}
