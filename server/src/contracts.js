import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

export class ApiError extends Error {
  constructor(status, code, message = code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function requireCondition(condition, status, code, message) {
  if (!condition) throw new ApiError(status, code, message);
}

export const token = () => randomBytes(32).toString('base64url');
export const digest = value => createHash('sha256').update(value).digest('hex');
export const id = z.string().uuid();
export const pin = z.string().regex(/^\d{6}$/);
export const nickname = z.string().trim().min(2).max(15).regex(/^[\p{L}\p{N} _-]+$/u);
export const avatarChoice = z.enum(['bolt', 'comet', 'orbit', 'ghost']).optional();
export const normalize = value => value.trim().toLowerCase().replace(/\s+/g, ' ');
const image = z.url({ protocol: /^https?$/ });
export const questionType = z.enum(['MCQ', 'MULTI', 'TRUE_FALSE', 'TYPE_ANSWER', 'POLL']);
export const question = z.object({
  type: questionType,
  text: z.string().trim().min(1).max(500),
  imageUrl: image.optional(),
  options: z.array(z.object({
    id: z.string().min(1).max(64),
    text: z.string().trim().min(1).max(200),
    isCorrect: z.boolean().default(false)
  })).max(4).default([]),
  acceptedAnswers: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  timeLimitSec: z.number().int().min(5).max(120),
  pointsMultiplier: z.union([z.literal(0), z.literal(1), z.literal(2)])
}).refine(q => {
  if (q.type === 'TYPE_ANSWER') return q.acceptedAnswers.length > 0 && q.options.length === 0;
  if (q.acceptedAnswers.length || new Set(q.options.map(o => o.id)).size !== q.options.length) return false;
  const correct = q.options.filter(o => o.isCorrect).length;
  if (q.type === 'POLL') return q.options.length >= 2 && correct === 0 && q.pointsMultiplier === 0;
  if (q.type === 'TRUE_FALSE') return q.options.length === 2 && correct === 1;
  if (q.type === 'MULTI') return correct >= 2;
  return q.options.length >= 2 && correct === 1;
}, 'Invalid options or answer key for this question type');

export const quiz = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().max(500).default(''),
  coverUrl: image.nullable().optional(),
  visibility: z.enum(['PRIVATE', 'PUBLIC']).default('PRIVATE'),
  subject: z.string().max(80).default(''),
  questions: z.array(question).max(100).default([])
});

export const answerInput = z.object({
  questionIndex: z.number().int().nonnegative(),
  optionIds: z.array(z.string().min(1).max(64)).min(1).max(4).optional(),
  text: z.string().trim().min(1).max(200).optional(),
  clientElapsedMs: z.number().nonnegative().optional()
}).refine(a => Boolean(a.optionIds) !== Boolean(a.text));

export function publicQuestion(q) {
  return {
    type: q.type, text: q.text, imageUrl: q.imageUrl, timeLimitSec: q.timeLimitSec,
    options: q.options.map(({ id, text }) => ({ id, text }))
  };
}
