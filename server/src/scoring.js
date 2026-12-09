import { normalize } from './contracts.js';

export function grade(q, input, responseMs, previousStreak) {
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

export function compensatedResponseMs({ receivedAt, releasedAt, pausedMs, rttMs, limitMs }) {
  return Math.round(Math.min(limitMs, Math.max(0, receivedAt - releasedAt - pausedMs - rttMs / 2)));
}
