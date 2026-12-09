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
