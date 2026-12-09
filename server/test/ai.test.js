import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateDrafts } from '../src/integrations.js';
import { createFakeDb } from '../test-support/fake-db.js';

const config = { aiKey: 'test-key', aiModel: 'test-model', aiBaseUrl: 'https://ai.test/v1/' };
const draft = {
  type: 'MCQ',
  text: 'What is 2 + 2?',
  options: [
    { id: 'a', text: '4', isCorrect: true },
    { id: 'b', text: '3', isCorrect: false }
  ],
  acceptedAnswers: [],
  timeLimitSec: 20,
  pointsMultiplier: 1
};

const response = (questions, content = JSON.stringify({ questions })) => ({
  ok: true,
  async json() {
    return {
      choices: [{ message: { content } }],
      usage: { total_tokens: 42 }
    };
  }
});

test('generates validated topic drafts from fenced JSON', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([draft],
    '```json\n' + JSON.stringify({ questions: [draft] }) + '\n```'));

  const result = await generateDrafts(db, 'host-1', {
    topic: 'Arithmetic', count: 1, types: ['MCQ'], difficulty: 'easy'
  }, undefined, config);

  assert.equal(result.requestedCount, 1);
  assert.equal(result.returnedCount, 1);
  assert.equal(result.partial, false);
  assert.equal(result.draftQuestions[0].text, draft.text);

  const job = await db.collection('aijobs').findOne({ _id: result.jobId });
  assert.equal(job.status, 'COMPLETED');
  assert.equal(job.source, 'TOPIC');
  assert.equal(job.partial, false);
  assert.equal(job.tokensUsed, 42);
});

test('returns partial drafts instead of failing when the model returns fewer', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([draft]));

  const result = await generateDrafts(db, 'host-1', {
    topic: 'Arithmetic', count: 3, types: ['MCQ']
  }, undefined, config);

  assert.equal(result.requestedCount, 3);
  assert.equal(result.returnedCount, 1);
  assert.equal(result.partial, true);
});

test('accepts comma-separated multipart question types', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([draft]));

  const result = await generateDrafts(db, 'host-1', {
    topic: 'Arithmetic', count: 1, types: 'MCQ,TRUE_FALSE'
  }, undefined, config);

  assert.equal(result.returnedCount, 1);
  assert.equal(result.partial, false);
});

test('rejects invalid JSON with a job failure record', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([], 'not json'));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config),
    error => error.code === 'AI_INVALID_OUTPUT' && error.status === 422
  );

  const job = await db.collection('aijobs').findOne({ status: 'FAILED' });
  assert.equal(job.error, 'AI_INVALID_OUTPUT');
});

test('rejects drafts whose type was not requested', async t => {
  const db = createFakeDb();
  const poll = {
    ...draft,
    type: 'POLL',
    pointsMultiplier: 0,
    options: [
      { id: 'a', text: 'A', isCorrect: false },
      { id: 'b', text: 'B', isCorrect: false }
    ]
  };
  t.mock.method(globalThis, 'fetch', async () => response([poll]));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config),
    error => error.code === 'AI_INVALID_OUTPUT'
  );
});

test('maps provider failures and missing configuration to API errors', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 500 }));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config),
    error => error.code === 'AI_GENERATION_FAILED' && error.status === 502
  );

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined,
      { aiKey: '', aiModel: '', aiBaseUrl: 'https://ai.test/v1' }),
    error => error.code === 'AI_UNAVAILABLE' && error.status === 503
  );
});

test('rejects non-PDF uploads before calling the provider', async t => {
  const db = createFakeDb();
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => response([draft]));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { count: 1, types: ['MCQ'] },
      { mimetype: 'text/plain', buffer: Buffer.from('hello') }, config),
    error => error.code === 'UNSUPPORTED_MEDIA' && error.status === 415
  );
  assert.equal(fetchMock.mock.callCount(), 0);
});
