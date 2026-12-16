import { performance } from 'node:perf_hooks';
import { z } from 'zod';
import { ApiError, id, pin, requireCondition } from './contracts.js';
import { gameNow, rooms } from './game.js';

const hostBinding = z.object({ gameId: id, token: z.string().max(4096) });
const playerBinding = z.object({ pin, playerToken: z.string().length(43) });
const commandInput = z.object({
  playerId: id.optional(), nickname: z.string().max(30).optional(), locked: z.boolean().optional(),
  projectorOnly: z.boolean().optional(),
  requestId: z.string().min(1).max(80).optional(), expectedStateVersion: z.number().int().nonnegative().optional()
});
const errorCode = error => error instanceof ApiError ? error.code :
  error instanceof z.ZodError ? 'VALIDATION_ERROR' : 'SERVER_ERROR';

export function bindRealtime(io, games, auth, { logging = false, logger = console } = {}) {
  io.on('connection', socket => {
    const limited = new Map();
    const samples = [];
    let binding = false;
    const probe = setInterval(() => {
      if (!socket.data.game) return;
      const issued = performance.now();
      socket.timeout(1000).emit('latency:probe', { serverTime: Date.now() }, error => {
        if (!error) {
          if (samples.length === 5) samples.shift();
          samples.push(Math.min(500, performance.now() - issued));
        }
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
          const result = await action(input ?? {}, gameNow());
          if (typeof ack === 'function') ack({ success: true, data: result });
          else if (event === 'answer:submit') socket.emit('answer:ack', result);
        } catch (error) {
          const code = errorCode(error);
          if (code === 'SERVER_ERROR') logger.error(error);
          if (typeof ack === 'function') ack({ success: false, error: { code } });
          else if (event === 'answer:submit') socket.emit('answer:ack', { accepted: false,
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
      if (game.paused && game.pauseReason === 'HOST_DISCONNECTED' && !game.finishing) game.resume();
      if (logging) logger.info(`[WS] Host authenticated game=${gameId}`);
      return game.snapshot();
    }));

    handle('player:connect', input => connect(async () => {
      const { pin, playerToken } = playerBinding.parse(input);
      const game = games.byPin(pin);
      const player = game.playerForToken(playerToken);
      socket.data.game = game;
      socket.data.player = player;
      game.playerConnected(player, socket.id);
      await socket.join([rooms.game(game.id), rooms.players(game.id), rooms.player(player.playerId)]);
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
      return game.submit(player, input, receivedAt, samples.length ? Math.min(...samples) : 0);
    });

    handle('ping', input => {
      limit('ping', 500);
      socket.emit('pong', z.number().parse(input));
    });

    const commands = {
      start: game => game.start(),
      next: game => game.advance(),
      skip: game => game.skip(),
      kick(game, { playerId }) {
        const player = game.players.get(playerId);
        requireCondition(player && !player.pending && !player.kicked, 404, 'PLAYER_NOT_FOUND');
        game.kick(player);
        game.personal(player, 'kicked', { code: 'KICKED' });
        io.in(rooms.player(playerId)).disconnectSockets();
      },
      rename(game, { playerId, nickname }) {
        const player = game.players.get(playerId);
        requireCondition(player && !player.pending && !player.kicked, 404, 'PLAYER_NOT_FOUND');
        game.rename(player, nickname);
      },
      'lock-lobby': (game, { locked = true }) => game.lock(locked),
      'projector-mode': (game, { projectorOnly = true }) => game.setProjectorOnly(projectorOnly),
      pause(game) {
        requireCondition(game.phase === 'QUESTION' && !game.paused, 409, 'INVALID_PHASE');
        game.pause('MANUAL');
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
        requireCondition(!game.paused || ['resume', 'end', 'kick', 'rename'].includes(name), 409, 'INVALID_PHASE');
        requireCondition(data.expectedStateVersion === undefined || data.expectedStateVersion === game.version, 409, 'STALE_STATE');
        const operation = command(game, data);
        if (logging && ['start', 'end', 'projector-mode', 'lock-lobby'].includes(name)) {
          logger.info(`[WS] Host command ${name} game=${game.id} phase=${game.phase}`);
        }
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
      if (player) game.playerDisconnected(player, socket.id);
      if (jwt) {
        game.hostSockets.delete(socket.id);
        if (logging) logger.info(`[WS] Host disconnected game=${game.id}`);
        if (!game.hostSockets.size) {
          if (game.paused) {
            game.pauseReason = 'HOST_DISCONNECTED';
            game.scheduleHostTimeout();
          } else {
            game.pause();
          }
        }
      }
    });
  });
}
