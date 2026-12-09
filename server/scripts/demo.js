import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import { isIPv4 } from 'node:net';
import { access } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

const entry = new URL('../dist/server.js', import.meta.url);
await access(entry).catch(() => { throw new Error('Run npm run build from the project root before starting the demo'); });
const port = Number(process.env.DEMO_PORT ?? 5080);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid DEMO_PORT');
const address = process.env.DEMO_LAN_IP || '127.0.0.1';
if (!isIPv4(address) || address === '0.0.0.0') throw new Error('Set DEMO_LAN_IP to your laptop IPv4 address');
const origin = 'http://' + address + ':' + port;
const mongo = await MongoMemoryServer.create();
const email = 'host@quizblitz.test';
const password = 'Quiz!9' + randomBytes(18).toString('base64url');
const adminEmail = 'admin@quizblitz.test';
const adminPassword = 'Quiz!9' + randomBytes(18).toString('base64url');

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
    PORT: String(port), HOST: address, CLIENT_URL: origin, MONGO_URI: mongo.getUri(),
    MONGO_DB: 'quizblitz_demo', JWT_SECRET: randomBytes(48).toString('base64url'),
    ADMIN_EMAIL: adminEmail, ADMIN_PASSWORD: adminPassword,
    BLOCKED_NICKNAMES: process.env.BLOCKED_NICKNAMES?.trim() || 'fuck,shit,bitch,asshole',
    ...(process.env.DEMO_LOAD === '1' && { PROJECTOR_ONLY_QUESTIONS: 'false' })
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
  const admin = await request('/auth/login', { email: adminEmail, password: adminPassword });
  await request('/admin/metrics', null, admin.accessToken);
  const { accessToken } = await request('/auth/register', { name: 'Demo Host', email, password });
  const seededQuiz = await request('/quizzes', {
    title: 'Space Dash', subject: 'Science', visibility: 'PUBLIC',
    questions: [{
      type: 'MCQ', text: 'Which planet is known as the Red Planet?', timeLimitSec: 20, pointsMultiplier: 1,
      options: [
        { id: 'mars', text: 'Mars', isCorrect: true }, { id: 'venus', text: 'Venus', isCorrect: false },
        { id: 'saturn', text: 'Saturn', isCorrect: false }, { id: 'earth', text: 'Earth', isCorrect: false }
      ]
    }, {
      type: 'TRUE_FALSE', text: 'The Sun is a star.', timeLimitSec: 10, pointsMultiplier: 1,
      options: [{ id: 'true', text: 'True', isCorrect: true }, { id: 'false', text: 'False' }]
    }]
  }, accessToken);
  const secondEmail = 'host2@quizblitz.test';
  const secondPassword = 'Quiz!9' + randomBytes(18).toString('base64url');
  const secondHost = await request('/auth/register', { name: 'Demo Host Two', email: secondEmail,
    password: secondPassword });
  const option = (text, isCorrect = false) => ({ id: text.toLowerCase(), text, isCorrect });
  const seeds = [
    ['Number Sprint', 'Math', 'TYPE_ANSWER', 'What is 12 times 8?', [], ['96'], 1],
    ['Ocean Life', 'Science', 'MULTI', 'Which of these are mammals?',
      [option('Dolphin', true), option('Whale', true), option('Shark')], [], 2],
    ['Class Pulse', 'Feedback', 'POLL', 'Which round would you like next?',
      [option('Science'), option('Math')], [], 0],
    ['Map Match', 'Geography', 'MCQ', 'Which country has Tokyo as its capital?',
      [option('Japan', true), option('India'), option('Brazil')], [], 1],
    ['Computer Basics', 'Technology', 'TRUE_FALSE', 'RAM is normally volatile.',
      [option('True', true), option('False')], [], 1]
  ];
  for (const [index, [title, subject, type, text, options, acceptedAnswers, pointsMultiplier]] of seeds.entries()) {
    await request('/quizzes', { title, subject, visibility: 'PUBLIC',
      questions: [{ type, text, options, acceptedAnswers, pointsMultiplier, timeLimitSec: 15 }]
    }, index < 2 ? accessToken : secondHost.accessToken);
  }

  // Seed report records in the disposable database without starting live timers.
  const seedClient = new MongoClient(mongo.getUri());
  try {
    const db = seedClient.db('quizblitz_demo');
    for (let index = 0; index < 3; index++) {
      const gameId = randomUUID();
      const endedAt = new Date(Date.now() - (index + 1) * 86400000);
      const players = ['Aarav', 'Riya', 'Ishaan'].map((nickname, rank) => ({
        _id: randomUUID(), gameId, nickname, nicknameKey: nickname.toLowerCase(),
        tokenHash: randomUUID(), rank: rank + 1, score: [940, 830, 0][rank],
        streak: rank < 2 ? 1 : 0, kicked: false
      }));
      await db.collection('games').insertOne({
        _id: gameId, hostId: seededQuiz.ownerId, quizId: seededQuiz._id, title: seededQuiz.title,
        pin: String(910000 + index), quizSnapshot: seededQuiz.questions,
        status: 'ENDED', active: false, phase: 'ENDED', finalIndices: [0], endedAt,
        createdAt: new Date(endedAt.getTime() - 60000), startedAt: new Date(endedAt.getTime() - 20000)
      });
      await db.collection('players').insertMany(players);
      await db.collection('rounds').insertOne({ gameId, index: 0,
        distribution: { mars: 2, venus: 1 },
        results: players.map((player, rank) => ({
          playerId: player._id, responseMs: [2400, 6800, 9400][rank],
          correct: rank < 2, score: player.score, optionIds: [rank < 2 ? 'mars' : 'venus']
        }))
      });
    }
  } finally {
    await seedClient.close();
  }
  if (process.env.DEMO_LOAD === '1') {
    const child = spawn(process.execPath, [fileURLToPath(new URL('./load-game.js', import.meta.url))], {
      stdio: 'inherit',
      env: { ...process.env, LOAD_SERVER_URL: origin, LOAD_HOST_TOKEN: accessToken,
        LOAD_QUIZ_ID: seededQuiz._id }
    });
    const [code] = await once(child, 'exit');
    await mongo.stop();
    process.exit(code ?? 1);
  }
  console.log('QuizBlitz demo: ' + origin);
  console.log('Local demo host: ' + email + ' / ' + password);
  console.log('Second demo host: ' + secondEmail + ' / ' + secondPassword);
  console.log('Local demo admin: ' + adminEmail + ' / ' + adminPassword);
} catch (error) {
  await mongo.stop();
  console.error(error.message);
  process.exit(1);
}
