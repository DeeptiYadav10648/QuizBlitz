export async function initializeStorage(db) {
  // Active state is owned by one process. After restart, unfinished games are
  // explicitly marked interrupted so stale active PINs can be reassigned.
  await db.collection('games').updateMany({ active: true }, {
    $set: { active: false, status: 'INTERRUPTED', phase: 'ENDED', endedAt: new Date() }
  });
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('rateLimits').createIndex({ resetTime: 1 }, { expireAfterSeconds: 0 }),
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('games').createIndex({ pin: 1 }, { unique: true, partialFilterExpression: { active: true } }),
    db.collection('games').createIndex({ hostId: 1, createdAt: -1 }),
    db.collection('games').createIndex({ hostId: 1, quizId: 1, startedAt: 1 }),
    db.collection('games').createIndex({ status: 1, createdAt: -1 }),
    db.collection('quizzes').createIndex({ ownerId: 1, createdAt: -1 }),
    db.collection('quizzes').createIndex({ ownerId: 1, updatedAt: -1 }),
    db.collection('quizzes').createIndex({ visibility: 1, subject: 1, createdAt: -1 }),
    db.collection('aijobs').createIndex({ hostId: 1, createdAt: -1 }),
    db.collection('aijobs').createIndex({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 }),
    db.collection('players').createIndex({ gameId: 1, score: -1 }),
    db.collection('players').createIndex({ gameId: 1, nicknameKey: 1 }),
    db.collection('players').createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection('rounds').createIndex({ gameId: 1, index: 1 }, { unique: true })
  ]);
}

export function gameRepository(db) {
  const games = db.collection('games');
  const players = db.collection('players');
  const rounds = db.collection('rounds');
  return {
    create: game => games.insertOne(game),
    join: player => players.insertOne(player),
    phase: (gameId, metadata) => games.updateOne({ _id: gameId, active: true }, { $set: metadata }),
    async round(gameId, index, results, distribution) {
      await rounds.replaceOne({ gameId, index }, { gameId, index, results, distribution }, { upsert: true });
    },
    async finish(gameId, rankings, finalIndices) {
      if (rankings.length) await players.bulkWrite(rankings.map(({ playerId, score, rank, streak, nickname, kicked }) => ({
        updateOne: { filter: { _id: playerId, gameId }, update: { $set: { score, rank, streak, nickname, kicked } } }
      })));
      await games.updateOne({ _id: gameId }, {
        $set: { status: 'ENDED', active: false, phase: 'ENDED', finalIndices, endedAt: new Date() }
      });
    }
  };
}
