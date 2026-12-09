import { randomInt, randomUUID } from 'node:crypto';
import { answerInput, digest, nickname, normalize, publicQuestion, requireCondition, token } from './contracts.js';

export const rooms = {
  game: id => 'game:' + id,
  host: id => 'host:' + id,
  player: id => 'player:' + id
};

function grade(q, input, responseMs, previousStreak) {
  const keys = q.options.filter(o => o.isCorrect).map(o => o.id);
  if (q.type === 'POLL') return { correct: null, points: 0, streak: previousStreak };
  const selected = input.optionIds ?? [];
  const hits = selected.filter(id => keys.includes(id)).length;
  const correct = q.type === 'TYPE_ANSWER'
    ? q.acceptedAnswers.some(key => normalize(key) === normalize(input.text))
    : hits === keys.length && hits === selected.length;
  const credit = q.type === 'MULTI'
    ? Math.max(0, (2 * hits - selected.length) / keys.length)
    : Number(correct);
  const streak = correct ? previousStreak + 1 : 0;
  const speed = 1000 * q.pointsMultiplier * (1 - responseMs / (2000 * q.timeLimitSec));
  const bonus = correct && q.pointsMultiplier ? Math.min(100 * (streak - 1), 500) : 0;
  return { correct, points: Math.round(speed * credit) + bonus, streak };
}

export class GameService {
  games = new Map();
  pins = new Map();
  launches = new Map();

  constructor(repository, emit, config) {
    this.repository = repository;
    this.emit = emit;
    this.config = config;
  }

  launch(quiz, hostId, key) {
    const cacheKey = key && hostId + ':' + key;
    if (!cacheKey) return this.create(quiz, hostId);
    const existing = this.launches.get(cacheKey);
    if (existing) {
      requireCondition(existing.quizId === quiz._id, 409, 'IDEMPOTENCY_CONFLICT');
      return existing.operation;
    }
    const operation = this.create(quiz, hostId);
    this.launches.set(cacheKey, { quizId: quiz._id, operation });
    operation.catch(() => this.launches.delete(cacheKey));
    const cleanup = setTimeout(() => this.launches.delete(cacheKey), 3600000);
    cleanup.unref();
    return operation;
  }

  async create(quiz, hostId) {
    requireCondition(quiz.questions.length, 409, 'QUIZ_EMPTY');
    for (let attempt = 0; attempt < 20; attempt++) {
      const record = {
        _id: randomUUID(), hostId, quizId: quiz._id,
        pin: String(randomInt(100000, 1000000)), title: quiz.title,
        quizSnapshot: quiz.questions, status: 'ACTIVE', active: true, createdAt: new Date()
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
  }

  game(event, payload) { this.emit(rooms.game(this.id), event, payload); }
  host(event, payload) { this.emit(rooms.host(this.id), event, payload); }
  personal(player, event, payload) { this.emit(rooms.player(player.playerId), event, payload); }

  async join(rawName) {
    requireCondition(this.phase === 'LOBBY' && !this.locked && !this.finishing, 409, 'LOBBY_LOCKED');
    requireCondition([...this.players.values()].filter(p => !p.kicked).length < this.config.maxPlayers, 409, 'GAME_FULL');
    const name = this.checkName(rawName);
    const playerToken = token();
    const playerId = randomUUID();
    const player = {
      playerId, nickname: name, tokenHash: digest(playerToken), score: 0, streak: 0,
      responseMs: 0, sockets: new Set(), answers: new Map(), joinedAt: Date.now(), pending: true
    };
    this.players.set(playerId, player);
    try {
      await this.repository.join({
        _id: playerId, gameId: this.id, nickname: name, tokenHash: player.tokenHash,
        score: 0, streak: 0, joinedAt: new Date(player.joinedAt)
      });
      player.pending = false;
    } catch (error) {
      this.players.delete(playerId);
      throw error;
    }
    this.roster();
    return { gameId: this.id, playerId, playerToken };
  }

  checkName(rawName, except) {
    const name = nickname.parse(rawName);
    const key = normalize(name);
    requireCondition(!this.config.blockedNames.some(word => key.includes(word)), 400, 'INVALID_NICKNAME');
    requireCondition(![...this.players.values()].some(p => p.playerId !== except && normalize(p.nickname) === key),
      409, 'NICKNAME_TAKEN');
    return name;
  }

  playerForToken(value) {
    const hash = digest(value);
    const player = [...this.players.values()].find(p => !p.pending && p.tokenHash === hash);
    requireCondition(player, 401, 'INVALID_TOKEN');
    requireCondition(!player.kicked, 403, 'KICKED');
    return player;
  }

  roster() {
    if (this.rosterTimer) return;
    this.rosterTimer = setTimeout(() => {
      this.rosterTimer = undefined;
      this.host('lobby:players', [...this.players.values()].filter(p => !p.pending && !p.kicked)
        .map(p => ({ playerId: p.playerId, nickname: p.nickname, connected: p.sockets.size > 0 })));
    }, 500);
  }

  snapshot(player) {
    const state = {
      gameId: this.id, pin: this.record.pin, phase: this.phase, currentIndex: this.index,
      stateVersion: this.version, paused: this.paused, locked: this.locked, serverTime: Date.now()
    };
    if (this.phase === 'QUESTION') Object.assign(state, {
      question: this.questionView(), remainingMs: this.paused ? this.remainingMs : Math.max(0, this.deadline - Date.now())
    });
    if (this.phase === 'REVEAL') state.reveal = this.revealPayload;
    if (this.phase === 'LEADERBOARD' || this.phase === 'PODIUM') state.top = this.top;
    if (player) {
      const answer = player.answers.get(this.index);
      Object.assign(state, { score: player.score, streak: player.streak, submitted: Boolean(answer) });
      if (this.phase !== 'QUESTION' && answer) state.result = this.result(player, answer);
      if (this.phase === 'PODIUM') state.final = this.finalRank(player);
    } else {
      state.players = [...this.players.values()].filter(p => !p.pending && !p.kicked).map(p => ({
        playerId: p.playerId, nickname: p.nickname, connected: p.sockets.size > 0
      }));
      state.playerCount = state.players.length;
    }
    return state;
  }

  setPhase(phase) {
    this.phase = phase;
    this.version++;
    this.game('game:state', { phase, currentIndex: this.index, stateVersion: this.version, paused: this.paused,
      locked: this.locked, serverTime: Date.now() });
  }

  questionView() {
    return {
      ...publicQuestion(this.record.quizSnapshot[this.index]), index: this.index,
      total: this.record.quizSnapshot.length, releasedAt: this.releasedAt, deadlineAt: this.deadline
    };
  }

  question() {
    clearTimeout(this.phaseTimer);
    this.index++;
    this.releasedAt = Date.now();
    this.pausedTime = 0;
    this.deadline = this.releasedAt + 1000 * this.record.quizSnapshot[this.index].timeLimitSec;
    this.scheduleReveal();
    this.setPhase('QUESTION');
    this.game('question:show', this.questionView());
  }

  scheduleReveal() {
    this.phaseTimer = setTimeout(() => this.reveal(), Math.max(0, this.deadline + this.config.graceMs - Date.now()));
  }

  submit(player, input, receivedAt, rtt) {
    const answer = answerInput.parse(input);
    requireCondition(!player.kicked, 403, 'KICKED');
    requireCondition(answer.questionIndex === this.index, 409, 'STALE_QUESTION');
    if (player.answers.has(this.index)) return { questionIndex: this.index, accepted: true };
    requireCondition(this.phase === 'QUESTION' && !this.paused && !this.finishing &&
      receivedAt <= this.deadline + this.config.graceMs, 409, 'ANSWER_WINDOW_CLOSED');
    const q = this.record.quizSnapshot[this.index];
    const ids = answer.optionIds ?? [];
    requireCondition(q.type === 'TYPE_ANSWER' ? Boolean(answer.text) :
      ids.length > 0 && (q.type === 'MULTI' || ids.length === 1) &&
      new Set(ids).size === ids.length && ids.every(id => q.options.some(option => option.id === id)),
    400, 'VALIDATION_ERROR');
    const responseMs = Math.round(Math.min(q.timeLimitSec * 1000,
      Math.max(0, receivedAt - this.releasedAt - this.pausedTime - rtt / 2)));
    const result = grade(q, answer, responseMs, player.streak);
    Object.assign(player, { score: player.score + result.points, streak: result.streak });
    if (q.type !== 'POLL') player.responseMs += responseMs;
    player.answers.set(this.index, { ...result, responseMs, optionIds: ids, text: answer.text });
    if (!this.countTimer) {
      this.countTimer = setTimeout(() => {
        this.countTimer = undefined;
        if (this.phase === 'QUESTION') this.host('answer:count', {
          answered: [...this.players.values()].filter(p => p.answers.has(this.index)).length,
          total: [...this.players.values()].filter(p => !p.pending && !p.kicked).length
        });
      }, 500);
    }
    const connected = [...this.players.values()].filter(p => !p.kicked && p.sockets.size);
    if (connected.length && connected.every(p => p.answers.has(this.index))) {
      queueMicrotask(() => {
        if (this.phase === 'QUESTION' && !this.paused && !this.finishing) this.reveal();
      });
    }
    return { questionIndex: this.index, accepted: true };
  }

  ranking() {
    return [...this.players.values()].filter(p => !p.pending).sort((a, b) =>
      Number(Boolean(a.kicked)) - Number(Boolean(b.kicked)) || b.score - a.score ||
      a.responseMs - b.responseMs || a.joinedAt - b.joinedAt
    ).map((p, i) => ({ playerId: p.playerId, rank: i + 1, score: p.score, streak: p.streak,
      nickname: p.nickname, kicked: Boolean(p.kicked) }));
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
    const distribution = Object.fromEntries(q.options.map(o => [o.id, 0]));
    for (const p of this.players.values()) {
      const answer = p.answers.get(this.index);
      if (!answer) {
        if (q.type !== 'POLL' && !p.pending && !p.kicked) {
          p.streak = 0;
          p.responseMs += q.timeLimitSec * 1000;
        }
        continue;
      }
      for (const id of answer.optionIds) distribution[id]++;
      results.push({ playerId: p.playerId, ...answer });
    }
    this.rounds.set(this.index, { results, distribution });
    this.revealPayload = { questionIndex: this.index, distribution,
      correctIds: q.options.filter(o => o.isCorrect).map(o => o.id),
      acceptedAnswers: q.type === 'TYPE_ANSWER' ? q.acceptedAnswers : undefined };
    this.setPhase('REVEAL');
    this.game('question:reveal', this.revealPayload);
    const ranks = new Map(this.ranking().map(p => [p.playerId, p.rank]));
    for (const entry of results) {
      const { playerId, correct, points, streak } = entry;
      this.personal(this.players.get(playerId), 'answer:result',
        { questionIndex: this.index, correct, points, streak, rank: ranks.get(playerId) });
    }
    const round = this.rounds.get(this.index);
    const index = this.index;
    round.write = this.repository.round(this.id, index, results, distribution).catch(error => {
      console.error('Round persistence failed', error);
      round.write = undefined;
    });
    if (this.index < this.record.quizSnapshot.length - 1 && !this.finishing) {
      this.revealDeadline = Date.now() + 5000;
      this.phaseTimer = setTimeout(() => this.leaderboard(), 5000);
    }
  }

  leaderboard() {
    clearTimeout(this.phaseTimer);
    const previous = this.previousRanks ?? new Map();
    const ranking = this.ranking().filter(p => !p.kicked);
    this.previousRanks = new Map(ranking.map(p => [p.playerId, p.rank]));
    this.top = ranking.slice(0, 5).map(p => ({ nickname: p.nickname, score: p.score,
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
      .map(({ rank, score, nickname }) => ({ rank, score, nickname }));
    this.setPhase('PODIUM');
    this.game('game:podium', this.top);
    for (const player of this.players.values()) {
      if (!player.kicked && !player.pending) this.personal(player, 'final:rank', this.finalRank(player));
    }
  }

  pause() {
    if (['ENDED', 'PODIUM'].includes(this.phase) || this.paused || this.finishing) return;
    clearTimeout(this.phaseTimer);
    this.remainingMs = this.phase === 'QUESTION' ? this.deadline - Date.now() :
      this.phase === 'REVEAL' && this.index < this.record.quizSnapshot.length - 1
        ? this.revealDeadline - Date.now() : null;
    this.pausedAt = Date.now();
    this.paused = true;
    this.version++;
    this.game('game:paused', { remainingMs: Math.max(0, this.remainingMs), stateVersion: this.version });
    this.hostTimeout = setTimeout(() => this.finish('HOST_TIMEOUT').catch(error => {
      console.error('Host-timeout finalization failed', error);
    }), 60000);
  }

  resume() {
    requireCondition(this.paused && !this.finishing, 409, 'INVALID_PHASE');
    clearTimeout(this.hostTimeout);
    this.paused = false;
    this.version++;
    if (this.phase === 'QUESTION') {
      this.pausedTime += Date.now() - this.pausedAt;
      this.deadline = Date.now() + this.remainingMs;
      this.scheduleReveal();
    }
    if (this.phase === 'REVEAL' && this.remainingMs !== null) {
      this.revealDeadline = Date.now() + this.remainingMs;
      this.phaseTimer = setTimeout(() => this.leaderboard(), Math.max(0, this.remainingMs));
    }
    this.game('game:resumed', {
      deadlineAt: this.phase === 'QUESTION' ? this.deadline : undefined, stateVersion: this.version
    });
  }

  async finish(reason = 'HOST_ENDED') {
    requireCondition(!this.finishing && this.phase !== 'ENDED', 409, 'INVALID_PHASE');
    this.finishing = true;
    clearTimeout(this.hostTimeout);
    clearTimeout(this.phaseTimer);
    clearTimeout(this.rosterTimer);
    if (this.phase === 'QUESTION') this.reveal();
    if (this.phase !== 'PODIUM') this.podium();
    try {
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
