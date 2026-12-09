import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grade, compensatedResponseMs } from '../src/scoring.js';
import { report, csv } from '../src/reports.js';
import { createFakeDb } from '../test-support/fake-db.js';

test('speed, streak and server RTT compensation match PS04 examples', () => {
  const q = { type: 'MCQ', timeLimitSec: 20, pointsMultiplier: 1, options: [{ id: 'a', isCorrect: true }] };
  const elapsed = compensatedResponseMs({ receivedAt: 5700, releasedAt: 1000, pausedMs: 300, rttMs: 400, limitMs: 20000 });
  assert.equal(elapsed, 4200);
  assert.deepEqual(grade(q, { optionIds: ['a'] }, elapsed, 0), { correct: true, points: 895, streak: 1 });
  assert.equal(grade(q, { optionIds: ['a'] }, elapsed, 1).points, 995);
  assert.deepEqual(grade({ ...q, pointsMultiplier: 0 }, { optionIds: ['a'] }, elapsed, 2),
    { correct: true, points: 0, streak: 3 });
  assert.equal(compensatedResponseMs({
    receivedAt: 1400, releasedAt: 1000, pausedMs: 0, rttMs: 1000, limitMs: 20000
  }), 0);
  assert.deepEqual(grade({ ...q, type: 'POLL' }, { optionIds: ['a'] }, elapsed, 2),
    { correct: null, points: 0, streak: 2 });
});

test('report totals and CSV include the full game when the player table is paginated', async () => {
  const db = createFakeDb();
  const game = { _id: 'g', hostId: 'h', status: 'ENDED', title: 'Space', finalIndices: [0, 1],
    startedAt: new Date('2026-01-01T00:00:00Z'), endedAt: new Date('2026-01-01T00:01:15Z'),
    quizSnapshot: [{ text: 'Question' }, { text: 'Poll' }] };
  await db.collection('users').insertOne({ _id: 'h', name: 'Demo Host' });
  const players = db.collection('players');
  await players.insertOne({ _id: 'p1', gameId: 'g', nickname: '=unsafe', score: 895, rank: 1, streak: 1 });
  await players.insertOne({ _id: 'p2', gameId: 'g', nickname: 'Second', score: 0, rank: 2, streak: 0 });
  await db.collection('rounds').insertOne({ _id: 'r1', gameId: 'g', index: 0, results: [
    { playerId: 'p1', correct: true, responseMs: 4200 },
    { playerId: 'p2', correct: false, responseMs: 5000 }
  ], distribution: { a: 1, b: 1 } });
  await db.collection('rounds').insertOne({ _id: 'r2', gameId: 'g', index: 1,
    results: [{ playerId: 'p1', correct: null, responseMs: 2000 }] });
  const page = await report(db, game, { page: 2, limit: 1, sort: '-score' });
  assert.equal(page.hostName, 'Demo Host');
  assert.equal(page.durationSec, 75);
  assert.equal(page.players[0].nickname, 'Second');
  assert.deepEqual(page.playerPagination, { page: 2, limit: 1, total: 2, totalPages: 2 });
  assert.equal(page.summary.avgAccuracy, 50);
  assert.equal(page.summary.completionRate, 0.5);
  assert.equal(page.questions[0].averageResponseMs, 4600);
  assert.equal(page.questions[1].accuracy, null);
  const exported = csv(await report(db, game));
  assert.ok(exported.includes("'=unsafe"));
  assert.ok(exported.includes('Second'));
});
