import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { GameService } from '../src/game.js';
import { bindRealtime } from '../src/realtime.js';

const playerCount = process.env.QUIZBLITZ_SOCKET_LOAD === '1' ? 300 : 3;

test('authenticated host, hidden scores, duplicate submission, reconnect and finalization', { timeout: 30000 }, async t => {
  const server = createServer();
  const io = new Server(server);
  const batches = [];
  const finishes = [];
  const games = new GameService({
    async create() {},
    async join() {},
    async round(...input) { batches.push(input); },
    async finish(...input) { finishes.push(input); }
  }, (room, event, payload) => io.to(room).emit(event, payload), {
    graceMs: 500, maxPlayers: 300, blockedNames: ['blocked', '-2'], projectorOnly: true
  });
  bindRealtime(io, games, {
    async verify(token) {
      assert.equal(token, 'demo-jwt');
      return { _id: 'owner', role: 'HOST', sessionId: 'session' };
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const clients = [];
  t.after(async () => {
    for (const socket of clients) socket.disconnect();
    for (const game of games.games.values()) {
      for (const timer of ['phaseTimer', 'hostTimeout', 'rosterTimer', 'countTimer', 'idleTimer']) clearTimeout(game[timer]);
    }
    await io.close();
  });
  async function client() {
    const socket = connect('http://127.0.0.1:' + server.address().port, { transports: ['websocket'] });
    clients.push(socket);
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    return socket;
  }
  const { gameId, pin } = await games.launch({ _id: 'quiz', title: 'Demo', questions: [{
    type: 'MCQ', text: '2 + 2?', options: [
      { id: 'a', text: '4', isCorrect: true }, { id: 'b', text: '3', isCorrect: false }
    ], acceptedAnswers: [], timeLimitSec: 20, pointsMultiplier: 1
  }] }, 'owner');
  const game = games.byId(gameId);
  const first = await game.join('Player One', 'bolt');
  await assert.rejects(game.join('PLAYER ONE'), error => {
    assert.equal(error.code, 'NICKNAME_TAKEN');
    assert.deepEqual(error.details.suggestions, ['PLAYER ONE-3', 'PLAYER ONE-4', 'PLAYER ONE-5']);
    return true;
  });
  await assert.rejects(game.join('Blocked Name'), { code: 'INVALID_NICKNAME' });
  const second = await game.join('Player Two', 'ghost');
  const third = await game.join('Player Three');
  const host = await client();
  const player = await client();
  const other = await client();
  const last = await client();
  const command = (socket, event, data = {}) => socket.timeout(2500).emitWithAck(event, data);
  assert.equal((await command(player, 'host:start')).error.code, 'UNAUTHORIZED');
  assert.equal((await command(host, 'host:authenticate', { gameId, token: 'demo-jwt' })).data.phase, 'LOBBY');
  const solo = (await command(player, 'player:connect', { pin, playerToken: first.playerToken })).data;
  assert.deepEqual(solo.identity, { nickname: 'Player One', avatar: 'bolt' });
  assert.deepEqual(solo.lobby, {
    total: 1,
    players: [{ playerId: first.playerId, nickname: 'Player One', connected: true, avatar: 'bolt' }]
  });
  const roomFilled = new Promise(resolve => {
    const onRoom = room => {
      if (room.total !== 3) return;
      player.off('lobby:room', onRoom);
      resolve(room);
    };
    player.on('lobby:room', onRoom);
  });
  await command(other, 'player:connect', { pin, playerToken: second.playerToken });
  await command(last, 'player:connect', { pin, playerToken: third.playerToken });
  assert.deepEqual((await roomFilled).players.map(p => p.avatar), ['bolt', 'ghost', undefined]);
  const additional = [];
  for (let first = 4; first <= playerCount; first += 25) {
    additional.push(...await Promise.all(Array.from({ length: Math.min(25, playerCount - first + 1) }, async (_, offset) => {
      const session = await game.join('Player ' + (first + offset));
      const player = await client();
      assert.equal((await command(player, 'player:connect', { pin, playerToken: session.playerToken })).success, true);
      return player;
    })));
  }
  const room = (await command(player, 'game:sync')).data.lobby;
  assert.equal(room.total, playerCount);
  assert.equal(room.players.length, Math.min(playerCount, 12));
  const shown = new Promise(resolve => player.once('question:show', resolve));
  const projected = new Promise(resolve => host.once('question:show', resolve));
  await command(host, 'host:start');
  const question = await shown;
  assert.deepEqual(question.options, [{ id: '1' }, { id: '2' }]);
  assert.equal(question.text, undefined);
  assert.equal(question.imageUrl, undefined);
  assert.equal((await projected).text, '2 + 2?');
  assert.equal(question.acceptedAnswers, undefined);
  const answer = { questionIndex: 0, optionIds: ['1'] };
  assert.equal((await command(player, 'answer:submit', answer)).data.accepted, true);
  player.disconnect();
  const rejoined = await client();
  const state = await command(rejoined, 'player:connect', { pin, playerToken: first.playerToken });
  assert.equal(state.data.submitted, true);
  assert.equal(state.data.score, 0);
  assert.equal(state.data.result, undefined);
  assert.equal(state.data.question.text, undefined);
  assert.deepEqual(state.data.question.options, [{ id: '1' }, { id: '2' }]);
  assert.equal((await command(rejoined, 'answer:submit', answer)).data.accepted, true);
  assert.equal((await command(rejoined, 'game:sync')).data.score, 0);
  const paused = new Promise(resolve => rejoined.once('game:paused', resolve));
  host.disconnect();
  assert.ok((await paused).remainingMs > 0);
  const replacementHost = await client();
  const resumed = await command(replacementHost, 'host:authenticate', { gameId, token: 'demo-jwt' });
  assert.equal(resumed.data.paused, false);
  assert.equal(resumed.data.roundResponses, undefined);
  const reveal = new Promise(resolve => rejoined.once('question:reveal', resolve));
  const result = new Promise(resolve => rejoined.once('answer:result', resolve));
  const hostAnswers = new Promise(resolve => replacementHost.once('question:responses', resolve));
  let leakedAnswers = false;
  rejoined.on('question:responses', () => { leakedAnswers = true; });
  await command(other, 'answer:submit', { questionIndex: 0, optionIds: ['2'] });
  assert.equal(game.phase, 'QUESTION');
  const latencies = await Promise.all([last, ...additional].map(async player => {
    const started = performance.now();
    const ack = await command(player, 'answer:submit', { questionIndex: 0, optionIds: ['2'] });
    assert.equal(ack.data?.accepted, true);
    return performance.now() - started;
  }));
  if (additional.length) {
    latencies.sort((a, b) => a - b);
    t.diagnostic(`300 connected players, ${latencies.length} simultaneous answer acknowledgements, p95 ${Math.round(latencies[Math.ceil(latencies.length * 0.95) - 1])} ms (local, database substituted)`);
  }
  assert.deepEqual((await reveal).correctIds, ['a']);
  assert.ok((await result).totalScore > 0);
  const responses = await hostAnswers;
  assert.deepEqual(responses.players.find(p => p.nickname === 'Player One').choices, ['4']);
  assert.deepEqual(responses.players.find(p => p.nickname === 'Player Two').choices, ['3']);
  assert.equal((await command(other, 'game:sync')).data.roundResponses, undefined);
  assert.deepEqual((await command(replacementHost, 'game:sync')).data.roundResponses, responses);
  assert.equal(leakedAnswers, false);
  await delay(110);
  assert.equal((await command(rejoined, 'answer:submit', { ...answer, optionIds: ['2'] })).error.code, 'ALREADY_ANSWERED');
  const final = new Promise(resolve => rejoined.once('final:rank', resolve));
  const podium = new Promise(resolve => replacementHost.once('game:podium', resolve));
  assert.equal((await command(replacementHost, 'host:next')).success, true);
  assert.equal((await final).rank, 1);
  assert.equal((await podium)[0].avatar, 'bolt');
  assert.equal(game.phase, 'PODIUM');
  await delay(110);
  assert.equal((await command(replacementHost, 'host:next', { expectedStateVersion: game.version - 1 })).error.code, 'STALE_STATE');
  await delay(110);
  assert.equal((await command(replacementHost, 'host:next')).success, true);
  assert.equal(batches.length, 1);
  assert.equal(batches[0][2].length, playerCount);
  assert.equal(finishes.length, 1);
  assert.equal(games.games.size, 0);
});

test('host can control projectorOnly at launch and toggle in LOBBY', { timeout: 15000 }, async t => {
  const server = createServer();
  const io = new Server(server);
  const games = new GameService({
    async create() {},
    async join() {},
    async phase() {},
    async round() {},
    async finish() {}
  }, (room, event, payload) => io.to(room).emit(event, payload), {
    graceMs: 500, maxPlayers: 300, blockedNames: [], projectorOnly: true
  });
  bindRealtime(io, games, {
    async verify(token) {
      assert.equal(token, 'demo-jwt');
      return { _id: 'owner', role: 'HOST', sessionId: 'session' };
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const clients = [];
  t.after(async () => {
    for (const socket of clients) socket.disconnect();
    for (const game of games.games.values()) {
      for (const timer of ['phaseTimer', 'hostTimeout', 'rosterTimer', 'countTimer', 'idleTimer']) clearTimeout(game[timer]);
    }
    await io.close();
  });
  async function client() {
    const socket = connect('http://127.0.0.1:' + server.address().port, { transports: ['websocket'] });
    clients.push(socket);
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    return socket;
  }
  const command = (socket, event, input = {}) =>
    socket.timeout(5000).emitWithAck(event, input);

  const quiz = {
    _id: 'quiz-p',
    title: 'Mode Test',
    questions: [{
      type: 'MCQ',
      text: '2 + 2?',
      options: [{ id: 'a', text: '4', isCorrect: true }, { id: 'b', text: '3', isCorrect: false }],
      acceptedAnswers: [],
      timeLimitSec: 20,
      pointsMultiplier: 1
    }]
  };

  await assert.rejects(async () => {
    await games.launch(quiz, 'owner', 'k1', { projectorOnly: false });
    await games.launch(quiz, 'owner', 'k1', { projectorOnly: true });
  }, { code: 'IDEMPOTENCY_CONFLICT' });

  const { gameId, pin } = await games.launch(quiz, 'owner', 'k2', { projectorOnly: false });
  const game = games.byId(gameId);
  const { playerToken } = await game.join('Student A');
  const host = await client();
  const player = await client();

  const hostSnap = await command(host, 'host:authenticate', { gameId, token: 'demo-jwt' });
  assert.equal(hostSnap.data.projectorOnly, false);
  const playerSnap = await command(player, 'player:connect', { pin, playerToken });
  assert.equal(playerSnap.data.projectorOnly, false);

  const toggledOn = new Promise(resolve => player.once('game:state', resolve));
  assert.equal((await command(host, 'host:projector-mode', { projectorOnly: true })).success, true);
  assert.equal((await toggledOn).projectorOnly, true);

  await delay(110);
  const toggledOff = new Promise(resolve => player.once('game:state', resolve));
  assert.equal((await command(host, 'host:projector-mode', { projectorOnly: false })).success, true);
  assert.equal((await toggledOff).projectorOnly, false);

  await delay(110);
  const playerQuestion = new Promise(resolve => player.once('question:show', resolve));
  assert.equal((await command(host, 'host:start')).success, true);
  const q = await playerQuestion;
  assert.equal(q.text, '2 + 2?');
  assert.equal(q.options[0].text, '4');
  assert.equal(q.projectorOnly, undefined);

  await delay(110);
  assert.equal((await command(host, 'host:projector-mode', { projectorOnly: true })).error.code, 'INVALID_PHASE');

  const result = new Promise(resolve => player.once('answer:result', resolve));
  const ack = await command(player, 'answer:submit', { questionIndex: 0, optionIds: ['a'] });
  assert.equal(ack.data.accepted, true);
  assert.equal((await result).correct, true);
});
