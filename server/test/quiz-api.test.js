import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { createApi, errorHandler } from '../src/api.js';
import { ApiError } from '../src/contracts.js';
import { createFakeDb } from '../test-support/fake-db.js';

const question = {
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

async function createTestApi(t) {
  const db = createFakeDb();
  let user = { _id: 'host-1', role: 'HOST', name: 'Host One' };
  const auth = {
    async verify(token) {
      if (token !== 'test-token') throw new ApiError(401, 'UNAUTHORIZED');
      return user;
    },
    async logout() {},
    async revokeUser() {}
  };
  const games = { games: new Map(), async launch() { return { gameId: 'game-1', pin: '123456' }; } };
  const io = { sockets: { sockets: new Map() } };
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createApi({ db, games, auth, io, config: { mediaConfigured: false }, ready: () => true }));
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1';
  return {
    db,
    base,
    setUser(next) { user = next; },
    async request(path, { method = 'GET', body, token = 'test-token', headers = {} } = {}) {
      return fetch(base + path, {
        method,
        headers: {
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...headers
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    }
  };
}

test('quiz CRUD, filtering, revisions, duplicate and library', async t => {
  const api = await createTestApi(t);
  const body = { title: 'Operating Systems', subject: 'OS', visibility: 'PUBLIC',
    questions: [{ ...question, pointsMultiplier: 0 }] };

  const created = await api.request('/quizzes', { method: 'POST', body });
  assert.equal(created.status, 201);
  const first = (await created.json()).data;
  assert.equal(first.questionCount, 1);
  assert.equal(first.questions[0].pointsMultiplier, 0);
  assert.equal(first.revision, 1);
  assert.equal(first.timesPlayed, 0);
  assert.ok(first.createdAt);
  assert.ok(first.updatedAt);
  assert.equal(created.headers.get('etag'), '"1"');

  const listed = await api.request('/quizzes?search=operating&sort=title');
  assert.equal(listed.status, 200);
  const page = (await listed.json()).data;
  assert.equal(page.total, 1);
  assert.equal(page.items[0].questions, undefined, 'list responses omit question bodies');

  const updated = await api.request('/quizzes/' + first._id, {
    method: 'PATCH', body: { title: 'Operating Systems Advanced' }, headers: { 'If-Match': '"1"' }
  });
  assert.equal(updated.status, 200);
  const second = (await updated.json()).data;
  assert.equal(second.revision, 2);
  assert.equal(second.title, 'Operating Systems Advanced');
  assert.equal(updated.headers.get('etag'), '"2"');

  const stale = await api.request('/quizzes/' + first._id, {
    method: 'PATCH', body: { title: 'Stale update' }, headers: { 'If-Match': '"1"' }
  });
  assert.equal(stale.status, 412);
  assert.equal((await stale.json()).error.code, 'STALE_REVISION');

  const duplicate = await api.request('/quizzes/' + first._id + '/duplicate', { method: 'POST', body: {} });
  assert.equal(duplicate.status, 201);
  const copy = (await duplicate.json()).data;
  assert.equal(copy.ownerId, first.ownerId);
  assert.equal(copy.title, 'Operating Systems Advanced (copy)');
  assert.equal(copy.timesPlayed, 0);
  assert.equal(copy.revision, 1);

  const library = await api.request('/library?search=operating&sort=title');
  assert.equal(library.status, 200);
  assert.equal((await library.json()).data.total, 1);

  const removed = await api.request('/quizzes/' + first._id, { method: 'DELETE' });
  assert.equal(removed.status, 200);
  assert.equal((await api.request('/quizzes/' + first._id)).status, 404);
});

test('quiz routes enforce auth, ownership and validation', async t => {
  const api = await createTestApi(t);
  const body = { title: 'Private quiz', questions: [question] };
  const created = await api.request('/quizzes', { method: 'POST', body });
  const quiz = (await created.json()).data;

  assert.equal((await api.request('/quizzes', { token: null })).status, 401);

  api.setUser({ _id: 'host-2', role: 'HOST', name: 'Host Two' });
  assert.equal((await api.request('/quizzes/' + quiz._id)).status, 404,
    'another host cannot read a private quiz');

  const invalid = await api.request('/quizzes', { method: 'POST', body: {
    title: 'Bad quiz',
    questions: [{ ...question, options: [
      { id: 'a', text: '4', isCorrect: true },
      { id: 'b', text: '3', isCorrect: true }
    ] }]
  } });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error.code, 'VALIDATION_ERROR');

  const invalidMultiplier = await api.request('/quizzes', { method: 'POST', body: {
    title: 'Invalid multiplier', questions: [{ ...question, pointsMultiplier: 3 }]
  } });
  assert.equal(invalidMultiplier.status, 400);
});

test('filters own quizzes by visibility, subject and search', async t => {
  const api = await createTestApi(t);
  await api.request('/quizzes', { method: 'POST', body: {
    title: 'Operating Systems', subject: 'OS', visibility: 'PUBLIC', questions: [question]
  } });
  await api.request('/quizzes', { method: 'POST', body: {
    title: 'Linear Algebra', subject: 'Math', visibility: 'PRIVATE', questions: [question]
  } });

  const publicOnly = await api.request('/quizzes?visibility=PUBLIC');
  assert.equal((await publicOnly.json()).data.total, 1);

  const mathOnly = await api.request('/quizzes?subject=Math');
  assert.equal((await mathOnly.json()).data.total, 1);

  const searched = await api.request('/quizzes?search=operating');
  assert.equal((await searched.json()).data.total, 1);
});

test('a public quiz can be copied by another host', async t => {
  const api = await createTestApi(t);
  const created = await api.request('/quizzes', { method: 'POST', body: {
    title: 'Shared quiz', visibility: 'PUBLIC', questions: [question]
  } });
  const source = (await created.json()).data;

  api.setUser({ _id: 'host-2', role: 'HOST', name: 'Host Two' });
  const copied = await api.request('/quizzes/' + source._id + '/duplicate', { method: 'POST', body: {} });
  assert.equal(copied.status, 201);
  const copy = (await copied.json()).data;
  assert.equal(copy.ownerId, 'host-2');
  assert.equal(copy.visibility, 'PRIVATE');
});
