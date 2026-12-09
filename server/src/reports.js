import { requireCondition } from './contracts.js';

const average = (sum, count) => count ? sum / count : 0;
const emptyMetrics = () => ({ correctCount: 0, incorrectCount: 0, answered: 0, elapsed: 0 });

export async function report(db, game, pagination) {
  requireCondition(game.status === 'ENDED', 409, 'REPORT_NOT_READY');
  const [players, rounds, host] = await Promise.all([
    db.collection('players').find({ gameId: game._id }, {
      projection: { _id: 1, nickname: 1, score: 1, rank: 1, kicked: 1, streak: 1 }
    }).sort({ rank: 1, _id: 1 }).toArray(),
    db.collection('rounds').find({ gameId: game._id, index: { $in: game.finalIndices ?? [] } }, {
      projection: { 'results.text': 0, 'results.optionIds': 0 }
    }).sort({ index: 1 }).toArray(),
    game.hostId ? db.collection('users').findOne({ _id: game.hostId }, { projection: { name: 1 } }) : null
  ]);
  const playerMetrics = new Map(players.map(p => [p._id, emptyMetrics()]));
  const questions = rounds.map(round => {
    const totals = emptyMetrics();
    for (const answer of round.results) {
      for (const metrics of [totals, playerMetrics.get(answer.playerId)]) {
        if (!metrics) continue;
        metrics.answered++;
        metrics.elapsed += answer.responseMs;
        if (answer.correct === true) metrics.correctCount++;
        if (answer.correct === false) metrics.incorrectCount++;
      }
    }
    const { elapsed, ...counts } = totals;
    const graded = totals.correctCount + totals.incorrectCount;
    return { index: round.index, text: game.quizSnapshot[round.index].text, ...counts,
      accuracy: graded ? totals.correctCount / graded : null,
      averageResponseMs: Math.round(average(elapsed, totals.answered)), distribution: round.distribution };
  });
  const rows = players.map(({ _id, nickname, score, rank, kicked, streak }) => {
    const { elapsed, ...metrics } = playerMetrics.get(_id);
    return { playerId: _id, nickname, score, rank: kicked ? null : rank, kicked: Boolean(kicked),
      streak: streak ?? 0, ...metrics, averageResponseMs: Math.round(average(elapsed, metrics.answered)) };
  });
  const active = rows.filter(p => !p.kicked);
  const gradedQuestions = questions.filter(q => q.accuracy !== null);
  const summary = {
    playerCount: rows.length, questionCount: questions.length,
    avgScore: Math.round(average(active.reduce((sum, p) => sum + p.score, 0), active.length)),
    avgAccuracy: Math.round(100 * average(gradedQuestions.reduce((sum, q) => sum + q.accuracy, 0), gradedQuestions.length)),
    completionRate: questions.length
      ? average(active.filter(p => p.answered === questions.length).length, active.length) : 0
  };
  let visiblePlayers = rows;
  let playerPagination;
  if (pagination) {
    const { page, limit, sort } = pagination;
    const direction = sort.startsWith('-') ? -1 : 1;
    const column = sort.replace(/^-/, '');
    const byRank = (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.playerId.localeCompare(b.playerId);
    const sorted = [...rows].sort((a, b) => {
      if (column === 'rank') {
        if (a.kicked !== b.kicked) return Number(a.kicked) - Number(b.kicked);
        return direction * byRank(a, b);
      }
      const primary = column === 'nickname' ? a.nickname.localeCompare(b.nickname) : a.score - b.score;
      return direction * primary || byRank(a, b);
    });
    visiblePlayers = sorted.slice((page - 1) * limit, page * limit);
    playerPagination = { page, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit) };
  }
  const durationSec = game.startedAt && game.endedAt
    ? Math.max(0, (new Date(game.endedAt) - new Date(game.startedAt)) / 1000) : null;
  return { gameId: game._id, title: game.title, hostName: host?.name ?? null,
    startedAt: game.startedAt ?? null, endedAt: game.endedAt, durationSec, playerCount: rows.length,
    summary, questions, hardest: [...gradedQuestions].sort((a, b) => a.accuracy - b.accuracy).slice(0, 3),
    players: visiblePlayers, ...(playerPagination && { playerPagination }) };
}

export function csv(data) {
  const field = value => {
    let text = String(value ?? '');
    if (/^[\s]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return ['rank,nickname,score,correct,incorrect,average_response_ms,streak,kicked',
    ...data.players.map(p => [p.rank, p.nickname, p.score, p.correctCount, p.incorrectCount,
      p.averageResponseMs, p.streak, p.kicked].map(field).join(','))
  ].join('\r\n') + '\r\n';
}
