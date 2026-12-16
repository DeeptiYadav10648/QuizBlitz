import { randomInt, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { ApiError, answerInput, digest, nickname, normalize, publicQuestion, requireCondition, token } from './contracts.js';

import { compensatedResponseMs, grade } from './scoring.js';

export const rooms = {
  game: id => 'game:' + id,
  players: id => 'players:' + id,
  host: id => 'host:' + id,
  player: id => 'player:' + id
};

// An epoch timestamp for the client, backed by a monotonic clock for gameplay.
export const gameNow = () => Math.floor(performance.timeOrigin + performance.now());

export class GameService {
  games = new Map();
  pins = new Map();
  launches = new Map();
  activeByHost = new Map();

  constructor(repository, emit, config) {
    this.repository = repository;
    this.emit = emit;
    this.config = config;
  }

  launch(quiz, hostId, key, options = {}) {
    const resolvedProjectorOnly = typeof options.projectorOnly === 'boolean'
      ? options.projectorOnly : Boolean(this.config.projectorOnly);
    const cacheKey = key && hostId + ':' + key;
    if (!cacheKey) return this.reserveLaunch(quiz, hostId, { projectorOnly: resolvedProjectorOnly });
    const existing = this.launches.get(cacheKey);
    if (existing) {
      requireCondition(existing.quizId === quiz._id && existing.projectorOnly === resolvedProjectorOnly,
        409, 'IDEMPOTENCY_CONFLICT');
      return existing.operation;
    }
    const operation = this.reserveLaunch(quiz, hostId, { projectorOnly: resolvedProjectorOnly });
    this.launches.set(cacheKey, { quizId: quiz._id, projectorOnly: resolvedProjectorOnly, operation });
    operation.catch(() => this.launches.delete(cacheKey));
    const cleanup = setTimeout(() => this.launches.delete(cacheKey), 3600000);
    cleanup.unref();
    return operation;
  }

  async reserveLaunch(quiz, hostId, options) {
    const active = this.activeByHost.get(hostId) ?? 0;
    requireCondition(active < 5, 409, 'TOO_MANY_ACTIVE_GAMES');
    this.activeByHost.set(hostId, active + 1);
    try {
      return await this.create(quiz, hostId, options);
    } catch (error) {
      this.releaseHostSlot(hostId);
      throw error;
    }
  }

  releaseHostSlot(hostId) {
    const count = this.activeByHost.get(hostId);
    if (count > 1) this.activeByHost.set(hostId, count - 1);
    else this.activeByHost.delete(hostId);
  }

  async create(quiz, hostId, options = {}) {
    requireCondition(quiz.questions.length, 409, 'QUIZ_EMPTY');
    const projectorOnly = typeof options.projectorOnly === 'boolean'
      ? options.projectorOnly : Boolean(this.config.projectorOnly);
    for (let attempt = 0; attempt < 20; attempt++) {
      const record = {
        _id: randomUUID(), hostId, quizId: quiz._id,
        pin: String(randomInt(100000, 1000000)), title: quiz.title,
        quizSnapshot: quiz.questions, status: 'ACTIVE', active: true, phase: 'LOBBY',
        currentIndex: -1, lobbyLocked: false, projectorOnly, createdAt: new Date()
      };
      try {
        await this.repository.create(record);
      } catch (error) {
        if (error.code === 11000) continue;
        throw error;
      }
      const game = new LiveGame(record, this.repository, this.emit, this.config, () => {
        this.games.delete(record._id);
        if (this.pins.get(record.pin) === game) this.pins.delete(record.pin);
        this.releaseHostSlot(hostId);
      });
      this.games.set(record._id, game);
      this.pins.set(record.pin, game);
      return { gameId: record._id, pin: record.pin };
    }
    throw new Error('Unable to allocate game PIN');
  }

  byId(id) {
    const game = this.games.get(id);
    requireCondition(game, 404, 'GAME_NOT_FOUND');
    return game;
  }

  byPin(pin) {
    const game = this.pins.get(pin);
    requireCondition(game, 404, 'GAME_NOT_FOUND');
    return game;
  }
}

class LiveGame {
  players = new Map();
  playersByToken = new Map();
  names = new Map();
  waiting = new Set();
  pendingJoins = new Set();
  rounds = new Map();
  commands = new Map();
  hostSockets = new Set();
  phase = 'LOBBY';
  index = -1;
  version = 0;
  locked = false;
  paused = false;
  finishing = false;

  constructor(record, repository, emit, config, onEnd) {
    Object.assign(this, { record, repository, emit, config, onEnd });
    this.id = record._id;
    this.projectorOnly = typeof record.projectorOnly === 'boolean'
      ? record.projectorOnly : Boolean(config.projectorOnly);
    this.idleTimer = setTimeout(() => this.expire('LOBBY_TIMEOUT'), 15 * 60 * 1000);
    this.idleTimer.unref();
  }

  game(event, payload) { this.emit(rooms.game(this.id), event, payload); }
  host(event, payload) { this.emit(rooms.host(this.id), event, payload); }
  personal(player, event, payload) { this.emit(rooms.player(player.playerId), event, payload); }

  async join(rawName, avatar) {
    requireCondition(this.phase === 'LOBBY' && !this.locked && !this.finishing, 409, 'LOBBY_LOCKED');
    requireCondition(this.players.size < this.config.maxPlayers, 409, 'GAME_FULL');
    const name = this.checkName(rawName);
    const playerToken = token();
    const playerId = randomUUID();
    const player = {
      playerId, nickname: name, avatar, tokenHash: digest(playerToken), score: 0, streak: 0,
      responseMs: 0, sockets: new Set(), answers: new Map(), joinedAt: Date.now(), pending: true
    };
    this.players.set(playerId, player);
    this.names.set(normalize(name), playerId);
    const operation = this.repository.join({
      _id: playerId, gameId: this.id, nickname: name, nicknameKey: normalize(name),
      ...(avatar && { avatar }),
      tokenHash: player.tokenHash, score: 0, streak: 0, connected: false, kicked: false,
      joinedAt: new Date(player.joinedAt)
    });
    this.pendingJoins.add(operation);
    try {
      await operation;
      player.pending = false;
      this.playersByToken.set(player.tokenHash, player);
    } catch (error) {
      this.players.delete(playerId);
      this.names.delete(normalize(name));
      throw error;
    } finally {
      this.pendingJoins.delete(operation);
    }
    this.roster();
    return { gameId: this.id, playerId, playerToken };
  }

  checkName(rawName, except) {
    const name = nickname.parse(rawName);
    const key = normalize(name);
    requireCondition(!this.config.blockedNames.some(word => key.includes(word)), 400, 'INVALID_NICKNAME');
    const owner = this.names.get(key);
    if (owner && owner !== except) {
      const suggestions = [];
      for (let i = 2; i <= this.config.maxPlayers + 4 && suggestions.length < 3; i++) {
        const suffix = '-' + i;
        const prefix = name.slice(0, 15 - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
        const candidate = prefix + suffix;
        const candidateKey = normalize(candidate);
        if (nickname.safeParse(candidate).success && !this.names.has(candidateKey) &&
          !this.config.blockedNames.some(word => candidateKey.includes(word))) {
          suggestions.push(candidate);
        }
      }
      throw new ApiError(409, 'NICKNAME_TAKEN', 'That nickname is already taken', { suggestions });
    }
    return name;
  }

  playerForToken(value) {
    const hash = digest(value);
    const player = this.playersByToken.get(hash);
    requireCondition(player, 401, 'INVALID_TOKEN');
    requireCondition(!player.kicked, 403, 'KICKED');
    return player;
  }

  rename(player, name) {
    const next = this.checkName(name, player.playerId);
    this.names.delete(normalize(player.nickname));
    this.names.set(normalize(next), player.playerId);
    player.nickname = next;
    this.roster();
  }

  playerConnected(player, socketId) {
    player.sockets.add(socketId);
    if (this.phase === 'QUESTION' && !player.answers.has(this.index)) this.waiting.add(player.playerId);
    this.roster();
  }

  playerDisconnected(player, socketId) {
    player.sockets.delete(socketId);
    if (!player.sockets.size) this.waiting.delete(player.playerId);
    this.checkEarlyReveal();
    if (this.phase !== 'ENDED') this.roster();
  }

  kick(player) {
    player.kicked = true;
    this.waiting.delete(player.playerId);
    this.checkEarlyReveal();
    this.roster();
  }

  checkEarlyReveal() {
    if (this.phase !== 'QUESTION' || this.paused || this.finishing || this.waiting.size ||
        ![...this.players.values()].some(player => !player.kicked && player.sockets.size)) return;
    this.reveal();
  }

  answerCount() {
    let answered = 0;
    let total = 0;
    for (const player of this.players.values()) {
      if (player.pending || player.kicked) continue;
      total++;
      if (player.answers.has(this.index)) answered++;
    }
    return { answered, total };
  }

  rosterView() {
    return [...this.players.values()].filter(p => !p.pending && !p.kicked).map(p => ({
      playerId: p.playerId, nickname: p.nickname, connected: p.sockets.size > 0, ...(p.avatar && { avatar: p.avatar })
    }));
  }

  lobbyRoom(roster = this.rosterView()) {
    const present = roster.filter(p => p.connected);
    return { total: present.length, players: present.slice(0, 12) };
  }

  roster() {
    if (this.rosterTimer) return;
    this.rosterTimer = setTimeout(() => {
      this.rosterTimer = undefined;
      const roster = this.rosterView();
      this.host('lobby:players', roster);
      if (this.phase === 'LOBBY') this.emit(rooms.players(this.id), 'lobby:room', this.lobbyRoom(roster));
    }, 500);
  }

  snapshot(player) {
    const state = {
      gameId: this.id, pin: this.record.pin, phase: this.phase, currentIndex: this.index,
      stateVersion: this.version, paused: this.paused, locked: this.locked,
      projectorOnly: this.projectorOnly, serverTime: gameNow()
    };
    if (this.phase === 'QUESTION') Object.assign(state, {
      question: this.questionView(Boolean(player)), remainingMs: this.paused ? this.remainingMs : Math.max(0, this.deadline - gameNow())
    });
    if (this.phase === 'REVEAL') state.reveal = this.revealPayload;
    if (!player && ['REVEAL', 'LEADERBOARD'].includes(this.phase)) {
      state.question = this.questionView();
      state.roundResponses = this.roundResponses;
    }
    if (this.phase === 'LEADERBOARD' || this.phase === 'PODIUM') state.top = this.top;
    if (player) {
      const answer = player.answers.get(this.index);
      Object.assign(state, { score: player.score, streak: player.streak, submitted: Boolean(answer) });
      state.identity = { nickname: player.nickname, avatar: player.avatar };
      if (this.phase === 'LOBBY') state.lobby = this.lobbyRoom();
      if (this.phase !== 'QUESTION' && answer) state.result = this.result(player, answer);
      if (this.phase === 'PODIUM') state.final = this.finalRank(player);
    } else {
      state.players = this.rosterView();
      state.playerCount = state.players.length;
      state.answerCount = this.answerCount();
    }
    return state;
  }

  setPhase(phase) {
    this.phase = phase;
    this.version++;
    if (phase !== 'ENDED' && this.repository.phase) {
      const metadata = {
        phase, currentIndex: this.index, lobbyLocked: this.locked, projectorOnly: this.projectorOnly
      };
      if (phase === 'QUESTION' && this.index === 0) metadata.startedAt = new Date(this.releasedAt);
      this.phaseWrite = Promise.resolve(this.phaseWrite)
        .then(() => this.repository.phase(this.id, metadata))
        .catch(error => console.error('Game phase metadata update failed', this.id, error));
    }
    this.game('game:state', { phase, currentIndex: this.index, stateVersion: this.version, paused: this.paused,
      locked: this.locked, projectorOnly: this.projectorOnly, serverTime: gameNow() });
  }

  start() {
    requireCondition(this.phase === 'LOBBY' && [...this.players.values()].some(p => !p.kicked && p.sockets.size),
      409, 'INVALID_PHASE');
    this.locked = true;
    this.question();
  }

  advance() {
    switch (this.phase) {
      case 'REVEAL':
        if (this.index === this.record.quizSnapshot.length - 1) this.podium();
        else this.leaderboard();
        return;
      case 'LEADERBOARD':
        return this.question();
      case 'PODIUM':
        return this.finish('COMPLETED');
      default:
        requireCondition(false, 409, 'INVALID_PHASE');
    }
  }

  skip() {
    requireCondition(this.phase === 'QUESTION' && !this.paused, 409, 'INVALID_PHASE');
    this.reveal();
  }

  lock(locked) {
    requireCondition(this.phase === 'LOBBY', 409, 'INVALID_PHASE');
    this.locked = locked;
    this.setPhase(this.phase);
  }

  setProjectorOnly(projectorOnly) {
    requireCondition(this.phase === 'LOBBY', 409, 'INVALID_PHASE');
    this.projectorOnly = Boolean(projectorOnly);
    this.record.projectorOnly = this.projectorOnly;
    this.setPhase(this.phase);
  }

  questionView(forPlayer = false) {
    const view = {
      ...publicQuestion(this.record.quizSnapshot[this.index]), index: this.index,
      total: this.record.quizSnapshot.length, releasedAt: this.releasedAt, deadlineAt: this.deadline,
      stateVersion: this.version
    };
    if (!forPlayer || !this.projectorOnly) return view;
    return {
      index: view.index, total: view.total, type: view.type, timeLimitSec: view.timeLimitSec,
      releasedAt: view.releasedAt, deadlineAt: view.deadlineAt, stateVersion: view.stateVersion,
      projectorOnly: true, options: view.options.map((_option, index) => ({ id: String(index + 1) }))
    };
  }

  question() {
    clearTimeout(this.phaseTimer);
    clearTimeout(this.idleTimer);
    this.index++;
    this.waiting = new Set([...this.players.values()]
      .filter(player => !player.kicked && player.sockets.size).map(player => player.playerId));
    this.releasedAt = gameNow();
    this.pausedTime = 0;
    this.deadline = this.releasedAt + 1000 * this.record.quizSnapshot[this.index].timeLimitSec;
    this.scheduleReveal();
    this.setPhase('QUESTION');
    if (this.projectorOnly) {
      this.host('question:show', this.questionView());
      this.emit(rooms.players(this.id), 'question:show', this.questionView(true));
    } else {
      this.game('question:show', this.questionView());
    }
  }

  scheduleReveal() {
    this.phaseTimer = setTimeout(() => this.reveal(), Math.max(0, this.deadline + this.config.graceMs - gameNow()));
  }

  submit(player, input, receivedAt, rtt) {
    const answer = answerInput.parse(input);
    requireCondition(!player.kicked, 403, 'KICKED');
    requireCondition(answer.questionIndex === this.index, 409, 'STALE_QUESTION');
    const q = this.record.quizSnapshot[this.index];
    const ids = (answer.optionIds ?? []).map(id => this.projectorOnly
      ? (/^[1-4]$/.test(id) ? q.options[Number(id) - 1]?.id : undefined)
      : id);
    const saved = player.answers.get(this.index);
    if (saved) {
      requireCondition(saved.text === answer.text && saved.optionIds.length === ids.length &&
        new Set(ids).size === ids.length && ids.every(id => saved.optionIds.includes(id)),
      409, 'ALREADY_ANSWERED');
      return { questionIndex: this.index, accepted: true };
    }
    requireCondition(this.phase === 'QUESTION' && !this.paused && !this.finishing &&
      receivedAt <= this.deadline + this.config.graceMs, 409, 'ANSWER_WINDOW_CLOSED');
    requireCondition(q.type === 'TYPE_ANSWER' ? Boolean(answer.text) :
      ids.length > 0 && (q.type === 'MULTI' || ids.length === 1) &&
      new Set(ids).size === ids.length && ids.every(id => q.options.some(option => option.id === id)),
    400, 'VALIDATION_ERROR');
    const responseMs = compensatedResponseMs({ receivedAt, releasedAt: this.releasedAt,
      pausedMs: this.pausedTime, rttMs: rtt, limitMs: q.timeLimitSec * 1000 });
    const result = grade(q, { ...answer, optionIds: ids }, responseMs, player.streak);
    player.answers.set(this.index, { ...result, responseMs, optionIds: ids, text: answer.text });
    this.waiting.delete(player.playerId);
    if (!this.countTimer) {
      this.countTimer = setTimeout(() => {
        this.countTimer = undefined;
        if (this.phase === 'QUESTION') this.host('answer:count', { ...this.answerCount(), questionIndex: this.index });
      }, 500);
    }
    if (!this.waiting.size) setImmediate(() => this.checkEarlyReveal());
    return { questionIndex: this.index, accepted: true };
  }

  ranking() {
    return [...this.players.values()].filter(p => !p.pending).sort((a, b) =>
      Number(Boolean(a.kicked)) - Number(Boolean(b.kicked)) || b.score - a.score ||
      a.responseMs - b.responseMs || a.joinedAt - b.joinedAt
    ).map((p, i) => ({ playerId: p.playerId, rank: i + 1, score: p.score, streak: p.streak,
      nickname: p.nickname, avatar: p.avatar, kicked: Boolean(p.kicked) }));
  }

  result(player, answer) {
    return { questionIndex: this.index, correct: answer.correct, points: answer.points,
      streak: answer.streak, rank: this.ranking().find(p => p.playerId === player.playerId)?.rank,
      totalScore: player.score };
  }

  reveal() {
    clearTimeout(this.phaseTimer);
    clearTimeout(this.countTimer);
    this.countTimer = undefined;
    const q = this.record.quizSnapshot[this.index];
    const results = [];
    const responses = [];
    const optionText = new Map(q.options.map(option => [option.id, option.text]));
    const distribution = Object.fromEntries(q.options.map(o => [o.id, 0]));
    for (const p of this.players.values()) {
      const answer = p.answers.get(this.index);
      if (p.kicked || p.pending) continue;
      responses.push({
        playerId: p.playerId, nickname: p.nickname, submitted: Boolean(answer),
        choices: answer?.optionIds.map(id => optionText.get(id)) ?? [],
        text: answer?.text, correct: answer?.correct
      });
      if (!answer) {
        if (q.type !== 'POLL' && !p.pending && !p.kicked) {
          p.streak = 0;
          p.responseMs += q.timeLimitSec * 1000;
        }
        continue;
      }
      p.score += answer.points;
      p.streak = answer.streak;
      if (q.type !== 'POLL') p.responseMs += answer.responseMs;
      for (const id of answer.optionIds) distribution[id]++;
      results.push({ playerId: p.playerId, ...answer });
    }
    this.rounds.set(this.index, { results, distribution });
    this.roundResponses = { questionIndex: this.index, players: responses };
    this.revealPayload = { questionIndex: this.index, distribution,
      correctIds: q.options.filter(o => o.isCorrect).map(o => o.id),
      acceptedAnswers: q.type === 'TYPE_ANSWER' ? q.acceptedAnswers : undefined };
    this.setPhase('REVEAL');
    this.game('question:reveal', this.revealPayload);
    this.host('question:responses', this.roundResponses);
    const ranks = new Map(this.ranking().map(p => [p.playerId, p.rank]));
    for (const player of this.players.values()) {
      if (player.pending || player.kicked || !player.sockets.size) continue;
      const answer = player.answers.get(this.index);
      this.personal(player, 'answer:result', {
        questionIndex: this.index, submitted: Boolean(answer), correct: answer?.correct,
        points: answer?.points ?? 0, streak: player.streak, rank: ranks.get(player.playerId),
        totalScore: player.score
      });
    }
    const round = this.rounds.get(this.index);
    const index = this.index;
    round.write = this.repository.round(this.id, index, results, distribution).catch(error => {
      console.error('Round persistence failed', error);
      round.write = undefined;
    });
    if (this.index < this.record.quizSnapshot.length - 1 && !this.finishing) {
      this.revealDeadline = gameNow() + 5000;
      this.phaseTimer = setTimeout(() => this.leaderboard(), 5000);
    }
  }

  leaderboard() {
    clearTimeout(this.phaseTimer);
    const previous = this.previousRanks ?? new Map();
    const ranking = this.ranking().filter(p => !p.kicked);
    this.previousRanks = new Map(ranking.map(p => [p.playerId, p.rank]));
    this.top = ranking.slice(0, 5).map(p => ({ nickname: p.nickname, avatar: p.avatar, score: p.score,
      rank: p.rank, rankDelta: (previous.get(p.playerId) ?? p.rank) - p.rank }));
    this.setPhase('LEADERBOARD');
    this.game('leaderboard', this.top);
  }

  finalRank(player) {
    const ranking = this.ranking().filter(p => !p.kicked);
    return { rank: ranking.find(p => p.playerId === player.playerId)?.rank,
      total: ranking.length, score: player.score };
  }

  podium() {
    this.top = this.ranking().filter(p => !p.kicked).slice(0, 3)
      .map(({ rank, score, nickname, avatar }) => ({ rank, score, nickname, avatar }));
    this.setPhase('PODIUM');
    this.game('game:podium', this.top);
    for (const player of this.players.values()) {
      if (!player.kicked && !player.pending) this.personal(player, 'final:rank', this.finalRank(player));
    }
  }

  pause(reason = 'HOST_DISCONNECTED') {
    if (['ENDED', 'PODIUM'].includes(this.phase) || this.paused || this.finishing) return;
    clearTimeout(this.phaseTimer);
    this.remainingMs = this.phase === 'QUESTION' ? this.deadline - gameNow() :
      this.phase === 'REVEAL' && this.index < this.record.quizSnapshot.length - 1
        ? this.revealDeadline - gameNow() : null;
    this.pausedAt = gameNow();
    this.paused = true;
    this.pauseReason = reason;
    this.version++;
    this.game('game:paused', { remainingMs: Math.max(0, this.remainingMs), stateVersion: this.version });
    if (reason === 'HOST_DISCONNECTED') this.scheduleHostTimeout();
  }

  scheduleHostTimeout() {
    clearTimeout(this.hostTimeout);
    this.hostTimeout = setTimeout(() => this.expire('HOST_TIMEOUT'), 60000);
    this.hostTimeout.unref();
  }

  expire(reason) {
    this.finish(reason).catch(error => {
      console.error('Game finalization failed', this.id, error);
      if (this.phase !== 'ENDED') {
        this.hostTimeout = setTimeout(() => this.expire(reason), 15000);
        this.hostTimeout.unref();
      }
    });
  }

  resume() {
    requireCondition(this.paused && !this.finishing, 409, 'INVALID_PHASE');
    clearTimeout(this.hostTimeout);
    this.paused = false;
    this.version++;
    if (this.phase === 'QUESTION') {
      this.pausedTime += gameNow() - this.pausedAt;
      this.deadline = gameNow() + this.remainingMs;
      this.scheduleReveal();
    }
    if (this.phase === 'REVEAL' && this.remainingMs !== null) {
      this.revealDeadline = gameNow() + this.remainingMs;
      this.phaseTimer = setTimeout(() => this.leaderboard(), Math.max(0, this.remainingMs));
    }
    this.game('game:resumed', {
      deadlineAt: this.phase === 'QUESTION' ? this.deadline : undefined, stateVersion: this.version
    });
    this.checkEarlyReveal();
  }

  async finish(reason = 'HOST_ENDED') {
    requireCondition(!this.finishing && this.phase !== 'ENDED', 409, 'INVALID_PHASE');
    this.finishing = true;
    clearTimeout(this.hostTimeout);
    clearTimeout(this.idleTimer);
    clearTimeout(this.phaseTimer);
    clearTimeout(this.rosterTimer);
    if (this.phase === 'QUESTION') this.reveal();
    if (this.phase !== 'PODIUM') this.podium();
    try {
      await Promise.allSettled(this.pendingJoins);
      await this.phaseWrite;
      await Promise.all([...this.rounds].map(async ([index, round]) => {
        await round.write;
        if (!round.write) await this.repository.round(this.id, index, round.results, round.distribution);
      }));
      await this.repository.finish(this.id, this.ranking(), [...this.rounds.keys()]);
    } catch (error) {
      this.finishing = false;
      throw error;
    }
    this.paused = false;
    this.setPhase('ENDED');
    this.game('game:ended', { gameId: this.id, reason });
    this.onEnd();
  }
}
