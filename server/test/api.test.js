import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApplication } from '../src/app.js';

test('HTTP routing, readiness and protected REST contracts', async t => {
  let databaseAvailable = true;
  const db = {
    collection: () => ({}),
    async command() {
      if (!databaseAvailable) throw new Error('Database unavailable');
    }
  };
  const { io, server } = createApplication(db, {
    clientOrigin: 'http://localhost:5173', jwtSecret: 'local-test-signing-secret-0123456789'
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => io.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1';
  assert.equal((await fetch(base + '/health/live')).status, 200);
  assert.equal((await fetch(base + '/health/ready')).status, 200);
  databaseAvailable = false;
  assert.equal((await fetch(base + '/health/ready')).status, 503);
  const quizzes = await fetch(base + '/quizzes');
  assert.equal(quizzes.status, 401);
  assert.equal((await quizzes.json()).error.code, 'UNAUTHORIZED');
  const invalid = await fetch(base + '/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'invalid' })
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error.code, 'VALIDATION_ERROR');
  assert.equal((await fetch(base + '/missing')).status, 404);
});

test('normalizes trailing slash in clientOrigin and supports trustProxy behind reverse proxies', async t => {
  const db = { collection: () => ({}), async command() {} };
  const { io, server } = createApplication(db, {
    clientOrigin: 'https://quizblitz.example/',
    jwtSecret: 'local-test-signing-secret-0123456789',
    trustProxy: true
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => io.close());
  const origin = 'http://127.0.0.1:' + server.address().port;

  const allowedCors = await fetch(origin + '/api/v1/health/ready', {
    headers: { Origin: 'https://quizblitz.example' }
  });
  assert.equal(allowedCors.status, 200);
  assert.equal(allowedCors.headers.get('access-control-allow-origin'), 'https://quizblitz.example');

  const blockedSocket = await fetch(origin + '/socket.io/?EIO=4&transport=polling', {
    headers: { Origin: 'https://evil.example' }
  });
  assert.equal(blockedSocket.status, 403);

  const allowedSocket = await fetch(origin + '/socket.io/?EIO=4&transport=polling', {
    headers: { Origin: 'https://quizblitz.example' }
  });
  assert.equal(allowedSocket.status, 200);

  // With trustProxy: true, 4 requests from distinct forwarded client IPs do not fail or cross-limit
  for (let i = 1; i <= 4; i++) {
    const res = await fetch(origin + '/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `203.0.113.${i}` },
      body: JSON.stringify({ email: 'invalid' })
    });
    assert.equal(res.status, 400);
  }
});

test('requestLogging records API traffic safely without query strings or healthy probe noise', async t => {
  const logs = [];
  const logger = {
    info: msg => logs.push(['info', msg]),
    warn: msg => logs.push(['warn', msg]),
    error: msg => logs.push(['error', msg])
  };
  const db = { collection: () => ({}), async command() {} };
  const { io, server } = createApplication(db, {
    clientOrigin: 'http://localhost:5173',
    jwtSecret: 'local-test-signing-secret-0123456789',
    requestLogging: true,
    logger
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => io.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1';

  assert.equal((await fetch(base + '/health/ready')).status, 200);
  assert.equal((await fetch(base + '/quizzes?token=secretValue')).status, 401);
  assert.equal((await fetch(base + '/missing')).status, 404);

  assert.equal(logs.length, 2);
  assert.equal(logs[0][0], 'warn');
  assert.match(logs[0][1], /^\[HTTP\] GET \/api\/v1\/quizzes 401 \d+\.\dms$/);
  assert.ok(!logs[0][1].includes('secretValue'));
  assert.match(logs[1][1], /^\[HTTP\] GET \/api\/v1\/missing 404 \d+\.\dms$/);
});
