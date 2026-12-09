import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApplication } from '../src/app.js';
import { createFakeDb } from '../test-support/fake-db.js';

test('Task A authentication, authorization and role management', async t => {
  const db = createFakeDb();
  const sessions = db.collection('sessions');
  sessions.deleteMany = async filter => {
    const items = await sessions.find(filter).toArray();
    for (const item of items) await sessions.deleteOne({ _id: item._id });
    return { deletedCount: items.length };
  };
  const { server, io, auth } = createApplication(db, {
    clientOrigin: 'http://localhost:5173', jwtSecret: 'local-test-signing-secret-0123456789'
  });
  await auth.bootstrap('admin@example.com', 'Admin123!');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => io.close());
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const request = (path, method = 'GET', body, token) => fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    ...(body && { body: JSON.stringify(body) })
  });
  const credentials = { email: 'host@example.com', password: 'Host123!' };
  assert.equal((await request('/auth/register', 'POST', { ...credentials, name: 'Host', password: 'weakpass' })).status, 400);
  const registered = await request('/auth/register', 'POST', { ...credentials, name: 'Host', role: 'ADMIN' });
  assert.equal(registered.status, 201);
  const host = (await registered.json()).data;
  assert.equal(host.user.role, 'HOST');
  assert.equal((await request('/auth/login', 'POST', { ...credentials, password: 'Wrong123!' })).status, 401);
  assert.equal((await request('/auth/me')).status, 401);
  assert.equal((await request('/admin/users', 'GET', null, host.accessToken)).status, 403);
  const admin = (await (await request('/auth/login', 'POST', { email: 'admin@example.com', password: 'Admin123!' })).json()).data;
  const users = await request('/admin/users', 'GET', null, admin.accessToken);
  assert.equal(users.status, 200);
  assert.ok((await users.json()).data.items.every(user => !('passwordHash' in user)));
  const changed = await request(`/admin/users/${host.user.id}`, 'PATCH', { role: 'ADMIN' }, admin.accessToken);
  assert.equal(changed.status, 200);
  assert.equal((await changed.json()).data.role, 'ADMIN');
  assert.equal((await request('/auth/me', 'GET', null, host.accessToken)).status, 401);
  const promoted = (await (await request('/auth/login', 'POST', credentials)).json()).data;
  assert.equal(promoted.user.role, 'ADMIN');
  assert.equal((await request(`/admin/users/${host.user.id}`, 'PATCH', { isActive: false }, admin.accessToken)).status, 200);
  assert.equal((await request('/auth/me', 'GET', null, promoted.accessToken)).status, 401);
  assert.equal((await request('/auth/login', 'POST', credentials)).status, 401);
  assert.equal((await request('/auth/login', 'POST', credentials)).status, 401);
  assert.equal((await request('/auth/login', 'POST', credentials)).status, 429);
  assert.equal((await request('/auth/register', 'POST', { ...credentials, email: 'other@example.com', name: 'Other' })).status, 201);
  assert.equal((await request('/auth/register', 'POST', { ...credentials, email: 'third@example.com', name: 'Third' })).status, 429);
});
