import { performance } from 'node:perf_hooks';
import { z } from 'zod';
import { ApiError, id, pin, requireCondition } from './contracts.js';
import { rooms } from './game.js';

const hostBinding = z.object({ gameId: id, token: z.string().max(4096) });
const playerBinding = z.object({ pin, playerToken: z.string().length(43) });
const commandInput = z.object({
  playerId: id.optional(), nickname: z.string().max(30).optional(), locked: z.boolean().optional(),
  requestId: z.string().min(1).max(80).optional(), expectedStateVersion: z.number().int().nonnegative().optional()
});
const errorCode = error => error instanceof ApiError ? error.code :
  error instanceof z.ZodError ? 'VALIDATION_ERROR' : 'SERVER_ERROR';

export function bindRealtime(io, games, auth) {
  io.on('connection', socket => {
    const limited = new Map();
    let rtt = 0;
    let binding = false;
    const probe = setInterval(() => {
      if (!socket.data.game) return;
      const issued = performance.now();
      socket.timeout(1000).emit('latency:probe', { serverTime: Date.now() }, error => {
        if (!error) rtt = Math.min(500, performance.now() - issued);
      });
    }, 10000);

    function limit(key, minimumMs) {
      const now = Date.now();
      requireCondition(now - (limited.get(key) ?? 0) >= minimumMs, 429, 'RATE_LIMITED');
      limited.set(key, now);
    }

    function handle(event, action) {
      socket.on(event, async (input, ack) => {
        if (typeof input === 'function') {
          ack = input;
          input = {};
        }
        try {
          const result = await action(input ?? {}, Date.now());
          if (typeof ack === 'function') ack({ success: true, data: result });
        } catch (error) {
          const code = errorCode(error);
          if (code === 'SERVER_ERROR') console.error(error);
          if (typeof ack === 'function') ack({ success: false, error: { code } });
          if (event === 'answer:submit') socket.emit('answer:ack', { accepted: false,
            questionIndex: Number.isInteger(input?.questionIndex) ? input.questionIndex : undefined, code });
        }
      });
    }

    async function connect(action) {
      limit('connect', 300);
      requireCondition(!binding && !socket.data.game, 409, 'ALREADY_CONNECTED');
      binding = true;
      try {
        const state = await action();
        socket.emit('game:state', state);
        return state;
      } finally {
        binding = false;
      }
    }

    handle('host:authenticate', input => connect(async () => {
      const { gameId, token } = hostBinding.parse(input);
      const user = await auth.verify(token);
      const game = games.byId(gameId);
      requireCondition(user.role === 'HOST' && user._id === game.record.hostId, 403, 'FORBIDDEN');
      requireCondition(socket.connected, 409, 'DISCONNECTED');
      socket.data.game = game;
      socket.data.jwt = token;
      socket.data.sessionId = user.sessionId;
      socket.data.userId = user._id;
      game.hostSockets.add(socket.id);
      await socket.join([rooms.game(gameId), rooms.host(gameId)]);
      if (game.paused && !game.finishing) game.resume();
      return game.snapshot();
    }));

    handle('player:connect', input => connect(async () => {
      const { pin, playerToken } = playerBinding.parse(input);
      const game = games.byPin(pin);
      const player = game.playerForToken(playerToken);
      socket.data.game = game;
      socket.data.player = player;
      player.sockets.add(socket.id);
      await socket.join([rooms.game(game.id), rooms.player(player.playerId)]);
      game.roster();
      return game.snapshot(player);
    }));

    handle('game:sync', async () => {
      limit('sync', 250);
      const { game, player, jwt } = socket.data;
      requireCondition(game, 401, 'UNAUTHORIZED');
      if (jwt) await auth.verify(jwt);
      requireCondition(!player?.kicked, 403, 'KICKED');
      return game.snapshot(player);
    });

    handle('answer:submit', (input, receivedAt) => {
      limit('answer', 100);
      const { game, player } = socket.data;
      requireCondition(game && player, 401, 'UNAUTHORIZED');
      const result = game.submit(player, input, receivedAt, rtt);
      socket.emit('answer:ack', result);
      return result;
    });

    handle('ping', input => {
      limit('ping', 500);
      socket.emit('pong', z.number().parse(input));
    });

    const commands = {
      start(game) {
        requireCondition(game.phase === 'LOBBY' && [...game.players.values()].some(p => !p.kicked && p.sockets.size),
          409, 'INVALID_PHASE');
        game.locked = true;
        game.question();
      },
      next(game) {
        requireCondition(['REVEAL', 'LEADERBOARD', 'PODIUM'].includes(game.phase), 409, 'INVALID_PHASE');
        if (game.phase === 'PODIUM') return game.finish();
        if (game.phase === 'LEADERBOARD') return game.question();
        if (game.index === game.record.quizSnapshot.length - 1) {
          game.podium();
          return game.finish('COMPLETED');
        }
        game.leaderboard();
      },
      skip(game) {
        requireCondition(game.phase === 'QUESTION' && !game.paused, 409, 'INVALID_PHASE');
        game.reveal();
      },
      kick(game, { playerId }) {
        const player = game.players.get(playerId);
        requireCondition(player && !player.pending && !player.kicked, 404, 'PLAYER_NOT_FOUND');
        player.kicked = true;
        game.personal(player, 'kicked', { code: 'KICKED' });
        io.in(rooms.player(playerId)).disconnectSockets();
        game.roster();
      },
      rename(game, { playerId, nickname }) {
        const player = game.players.get(playerId);
        requireCondition(player && !player.pending && !player.kicked, 404, 'PLAYER_NOT_FOUND');
        player.nickname = game.checkName(nickname, playerId);
        game.roster();
      },
      'lock-lobby'(game, { locked = true }) {
        requireCondition(game.phase === 'LOBBY', 409, 'INVALID_PHASE');
        game.locked = locked;
        game.setPhase(game.phase);
      },
      pause(game) {
        requireCondition(game.phase === 'QUESTION' && !game.paused, 409, 'INVALID_PHASE');
        game.pause();
      },
      resume: game => game.resume(),
      end: game => game.finish()
    };

    for (const [name, command] of Object.entries(commands)) {
      handle('host:' + name, async input => {
        limit('command:' + name, 100);
        const { game, jwt } = socket.data;
        requireCondition(game && jwt, 401, 'UNAUTHORIZED');
        await auth.verify(jwt);
        requireCondition(socket.connected, 409, 'DISCONNECTED');
        const data = commandInput.parse(input);
        const cached = data.requestId && game.commands.get(data.requestId);
        if (cached) {
          requireCondition(cached.name === name && cached.input === JSON.stringify(data), 409, 'IDEMPOTENCY_CONFLICT');
          return cached.outcome;
        }
        requireCondition(!game.finishing && game.phase !== 'ENDED', 409, 'INVALID_PHASE');
        requireCondition(data.expectedStateVersion === undefined || data.expectedStateVersion === game.version, 409, 'STALE_STATE');
        const operation = command(game, data);
        const outcome = Promise.resolve(operation).then(() => ({ stateVersion: game.version }));
        if (data.requestId) {
          if (game.commands.size >= 256) game.commands.delete(game.commands.keys().next().value);
          game.commands.set(data.requestId, { name, input: JSON.stringify(data), outcome });
          outcome.catch(() => game.commands.delete(data.requestId));
        }
        return outcome;
      });
    }

    socket.on('disconnect', () => {
      clearInterval(probe);
      const { game, player, jwt } = socket.data;
      if (player) {
        player.sockets.delete(socket.id);
        if (game.phase !== 'ENDED') game.roster();
      }
      if (jwt) {
        game.hostSockets.delete(socket.id);
        if (!game.hostSockets.size) game.pause();
      }
    });
  });
}
