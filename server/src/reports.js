import { requireCondition } from './contracts.js';

export async function report(db, game) {
  requireCondition(game.status === 'ENDED', 409, 'REPORT_NOT_READY');
  const [players, rounds] = await Promise.all([
    db.collection('players').find({ gameId: game._id }, { projection: { tokenHash: 0 } }).sort({ rank: 1 }).toArray(),
    db.collection('rounds').find({ gameId: game._id, index: { $in: game.finalIndices } }).sort({ index: 1 }).toArray()
  ]);
  const questions = rounds.map(round => {
    const graded = round.results.filter(result => result.correct !== null);
    const correct = graded.filter(result => result.correct).length;
    return { index: round.index, text: game.quizSnapshot[round.index].text, answered: round.results.length,
      accuracy: graded.length ? correct / graded.length : null, distribution: round.distribution };
  });
  return {
    gameId: game._id, title: game.title, endedAt: game.endedAt, playerCount: players.length,
    questions, hardest: questions.filter(q => q.accuracy !== null).sort((a, b) => a.accuracy - b.accuracy).slice(0, 3),
    players: players.map(({ _id, nickname, score, rank, kicked }) => ({
      playerId: _id, nickname, score, rank: kicked ? null : rank, kicked: Boolean(kicked)
    }))
  };
}

export function csv(data) {
  const field = value => {
    let text = String(value ?? '');
    if (/^[\s]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return ['rank,nickname,score,kicked',
    ...data.players.map(p => [p.rank, p.nickname, p.score, p.kicked].map(field).join(','))
  ].join('\r\n') + '\r\n';
}
