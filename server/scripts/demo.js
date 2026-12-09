import { randomBytes } from 'node:crypto';
import { access } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

const entry = new URL('../dist/server.js', import.meta.url);
await access(entry).catch(() => { throw new Error('Run npm run build from the project root before starting the demo'); });
const port = Number(process.env.DEMO_PORT ?? 5080);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid DEMO_PORT');
const origin = 'http://127.0.0.1:' + port;
const mongo = await MongoMemoryServer.create();
const email = 'host@quizblitz.test';
const password = 'Quiz!9' + randomBytes(18).toString('base64url');

async function request(route, body, token) {
  const response = await fetch(origin + '/api/v1' + route, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(5000)
  });
  const result = await response.json();
  if (!result.success) throw new Error(result.error?.code ?? 'HTTP_' + response.status);
  return result.data;
}

try {
  Object.assign(process.env, {
    PORT: String(port), HOST: '127.0.0.1', CLIENT_URL: origin, MONGO_URI: mongo.getUri(),
    MONGO_DB: 'quizblitz_demo', JWT_SECRET: randomBytes(48).toString('base64url'),
    ADMIN_EMAIL: '', ADMIN_PASSWORD: ''
  });
  await import(entry.href);
  for (let attempt = 0; ; attempt++) {
    try {
      await request('/health/ready');
      break;
    } catch (error) {
      if (attempt > 25) throw error;
      await delay(150);
    }
  }
  const { accessToken } = await request('/auth/register', { name: 'Demo Host', email, password });
  await request('/quizzes', {
    title: 'Space Dash', subject: 'Science', visibility: 'PUBLIC',
    questions: [{
      type: 'MCQ', text: 'Which planet is known as the Red Planet?', timeLimitSec: 20, pointsMultiplier: 1,
      options: [
        { id: 'mars', text: 'Mars', isCorrect: true }, { id: 'venus', text: 'Venus', isCorrect: false },
        { id: 'saturn', text: 'Saturn', isCorrect: false }, { id: 'earth', text: 'Earth', isCorrect: false }
      ]
    }]
  }, accessToken);
  console.log('QuizBlitz demo: ' + origin);
  console.log('Local demo host: ' + email + ' / ' + password);
} catch (error) {
  await mongo.stop();
  console.error(error.message);
  process.exit(1);
}
