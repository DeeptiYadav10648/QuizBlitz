import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { GameService } from '../src/game.js';
import { bindRealtime } from '../src/realtime.js';

test('authenticated host, hidden answers, duplicate submission, reconnect and durable finalization', async t => {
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
    graceMs: 500, maxPlayers: 300, blockedNames: []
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
      for (const timer of ['phaseTimer', 'hostTimeout', 'rosterTimer', 'countTimer']) clearTimeout(game[timer]);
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
  const first = await game.join('Player One');
  const second = await game.join('Player Two');
  const host = await client();
  const player = await client();
  const other = await client();
  const command = (socket, event, data = {}) => socket.timeout(2500).emitWithAck(event, data);
  assert.equal((await command(player, 'host:start')).error.code, 'UNAUTHORIZED');
  assert.equal((await command(host, 'host:authenticate', { gameId, token: 'demo-jwt' })).data.phase, 'LOBBY');
  await command(player, 'player:connect', { pin, playerToken: first.playerToken });
  await command(other, 'player:connect', { pin, playerToken: second.playerToken });
  const shown = new Promise(resolve => player.once('question:show', resolve));
  await command(host, 'host:start');
  const question = await shown;
  assert.deepEqual(question.options, [{ id: 'a', text: '4' }, { id: 'b', text: '3' }]);
  assert.equal(question.acceptedAnswers, undefined);
  const answer = { questionIndex: 0, optionIds: ['a'] };
  assert.equal((await command(player, 'answer:submit', answer)).data.accepted, true);
  player.disconnect();
  const rejoined = await client();
  const state = await command(rejoined, 'player:connect', { pin, playerToken: first.playerToken });
  assert.equal(state.data.submitted, true);
  const originalScore = state.data.score;
  assert.ok(originalScore > 0);
  assert.equal((await command(rejoined, 'answer:submit', answer)).data.accepted, true);
  assert.equal((await command(rejoined, 'game:sync')).data.score, originalScore);
  const paused = new Promise(resolve => rejoined.once('game:paused', resolve));
  host.disconnect();
  assert.ok((await paused).remainingMs > 0);
  const replacementHost = await client();
  const resumed = await command(replacementHost, 'host:authenticate', { gameId, token: 'demo-jwt' });
  assert.equal(resumed.data.paused, false);
  const reveal = new Promise(resolve => rejoined.once('question:reveal', resolve));
  await command(other, 'answer:submit', { questionIndex: 0, optionIds: ['b'] });
  assert.deepEqual((await reveal).correctIds, ['a']);
  const final = new Promise(resolve => rejoined.once('final:rank', resolve));
  assert.equal((await command(replacementHost, 'host:next')).success, true);
  assert.equal((await final).rank, 1);
  assert.equal(batches.length, 1);
  assert.equal(batches[0][2].length, 2);
  assert.equal(finishes.length, 1);
  assert.equal(games.games.size, 0);
});
