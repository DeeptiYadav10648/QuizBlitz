import { performance } from 'node:perf_hooks';
import { io } from 'socket.io-client';

const origin = (process.env.LOAD_SERVER_URL ?? 'http://localhost:5000').replace(/\/$/, '');
const hostToken = process.env.LOAD_HOST_TOKEN;
const quizId = process.env.LOAD_QUIZ_ID;
const count = Number(process.env.LOAD_PLAYERS ?? 300);
if (!hostToken || !quizId || !Number.isInteger(count) || count < 1 || count > 300) {
  throw new Error('Set LOAD_HOST_TOKEN, LOAD_QUIZ_ID and optionally LOAD_PLAYERS (1–300)');
}

const sockets = [];
let host;
let createdGame;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(path, body, token) {
  const response = await fetch(origin + '/api/v1' + path, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(10000),
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
    body: body && JSON.stringify(body)
  });
  const result = await response.json();
  if (!result.success) throw new Error(result.error?.code ?? 'HTTP_' + response.status);
  return result.data;
}

async function connect() {
  const socket = io(origin, { transports: ['websocket'], forceNew: true, reconnection: false, timeout: 5000 });
  sockets.push(socket);
  socket.on('latency:probe', (_request, ack) => ack());
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  return socket;
}

async function emit(socket, event, input = {}) {
  const result = await socket.timeout(5000).emitWithAck(event, input);
  if (!result?.success) throw new Error(event + ': ' + result?.error?.code);
  return result.data;
}

function waitFor(socket, event) {
  return new Promise((resolve, reject) => {
    const callback = payload => { clearTimeout(timer); resolve(payload); };
    const timer = setTimeout(() => {
      socket.off(event, callback);
      reject(new Error('Timed out waiting for ' + event));
    }, 125000);
    timer.unref();
    socket.once(event, callback);
  });
}

const percentile = (samples, fraction) => [...samples].sort((a, b) => a - b)
  [Math.max(0, Math.ceil(samples.length * fraction) - 1)];

try {
  const { gameId, pin } = await request('/games', { quizId }, hostToken);
  createdGame = gameId;
  host = await connect();
  await emit(host, 'host:authenticate', { gameId, token: hostToken });
  const joins = [];
  const players = [];
  const joinStarted = performance.now();
  for (let first = 0; first < count; first += 30) {
    const group = await Promise.all(Array.from({ length: Math.min(30, count - first) }, async (_, offset) => {
      const started = performance.now();
      const { playerToken } = await request('/games/' + pin + '/join', { nickname: 'Load ' + (first + offset + 1) });
      const socket = await connect();
      await emit(socket, 'player:connect', { pin, playerToken });
      joins.push(performance.now() - started);
      return socket;
    }));
    players.push(...group);
  }
  const durationMs = performance.now() - joinStarted;
  let question = await Promise.all([
    waitFor(players[0], 'question:show'), emit(host, 'host:start')
  ]).then(([shown]) => shown);
  const answers = [];
  const errors = [];
  let attempts = 0;
  while (true) {
    const revealed = waitFor(host, 'question:reveal');
    const input = question.type === 'TYPE_ANSWER' ? { text: 'load test' } : { optionIds: [question.options[0].id] };
    await sleep(Math.max(0, question.deadlineAt - question.releasedAt - 850));
    await Promise.all(players.map(async player => {
      const started = performance.now();
      attempts++;
      try {
        const ack = await emit(player, 'answer:submit', { questionIndex: question.index, ...input });
        if (!ack.accepted) throw new Error('Answer was not accepted');
        answers.push(performance.now() - started);
      } catch (error) {
        errors.push(error.message);
      }
    }));
    await revealed;
    if (question.index + 1 === question.total) break;
    await Promise.all([waitFor(host, 'leaderboard'), emit(host, 'host:next')]);
    await sleep(110);
    [question] = await Promise.all([waitFor(players[0], 'question:show'), emit(host, 'host:next')]);
  }
  await emit(host, 'host:next');
  await sleep(110);
  await emit(host, 'host:next');
  createdGame = null;
  await request('/games/' + gameId + '/report', null, hostToken);
  const joinP95Ms = Math.round(percentile(joins, 0.95));
  const ackP95Ms = answers.length ? Math.round(percentile(answers, 0.95)) : null;
  console.log(JSON.stringify({ players: count, joinTotalMs: Math.round(durationMs), joinP95Ms,
    attempts, acknowledged: answers.length, ackP95Ms, errors: errors.length, examples: errors.slice(0, 3) }));
  if (errors.length || joinP95Ms >= 2000 || ackP95Ms === null || ackP95Ms >= 200) process.exitCode = 1;
} finally {
  if (createdGame && host?.connected) {
    try { await emit(host, 'host:end'); }
    catch (error) { console.error('Load game cleanup failed:', error.message); }
  }
  for (const socket of sockets) socket.disconnect();
}
