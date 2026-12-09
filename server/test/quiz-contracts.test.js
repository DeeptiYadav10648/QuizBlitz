import assert from 'node:assert/strict';
import { test } from 'node:test';
import { question, quiz } from '../src/contracts.js';

const mcq = {
  type: 'MCQ',
  text: 'What is 2 + 2?',
  options: [
    { id: 'a', text: '4', isCorrect: true },
    { id: 'b', text: '3', isCorrect: false }
  ],
  acceptedAnswers: [],
  timeLimitSec: 20,
  pointsMultiplier: 1
};

test('question schema accepts each supported question type', () => {
  assert.equal(question.safeParse(mcq).success, true);
  assert.equal(question.safeParse({
    ...mcq,
    type: 'MULTI',
    options: [
      { id: 'a', text: 'A', isCorrect: true },
      { id: 'b', text: 'B', isCorrect: true },
      { id: 'c', text: 'C', isCorrect: false }
    ]
  }).success, true);
  assert.equal(question.safeParse({
    ...mcq,
    type: 'TRUE_FALSE',
    options: [
      { id: 'true', text: 'True', isCorrect: true },
      { id: 'false', text: 'False', isCorrect: false }
    ]
  }).success, true);
  assert.equal(question.safeParse({
    ...mcq,
    type: 'TYPE_ANSWER',
    options: [],
    acceptedAnswers: ['4', 'four']
  }).success, true);
  assert.equal(question.safeParse({
    ...mcq,
    type: 'POLL',
    options: [
      { id: 'a', text: 'A', isCorrect: false },
      { id: 'b', text: 'B', isCorrect: false }
    ],
    pointsMultiplier: 0
  }).success, true);
});

test('question schema rejects invalid keys and option shapes', () => {
  assert.equal(question.safeParse({ ...mcq, options: [
    { id: 'a', text: '4', isCorrect: true },
    { id: 'b', text: '3', isCorrect: true }
  ] }).success, false, 'MCQ needs exactly one correct option');

  assert.equal(question.safeParse({ ...mcq, type: 'MULTI', options: [
    { id: 'a', text: 'A', isCorrect: true },
    { id: 'b', text: 'B', isCorrect: false }
  ] }).success, false, 'MULTI needs at least two correct options');

  assert.equal(question.safeParse({ ...mcq, type: 'TYPE_ANSWER', options: [], acceptedAnswers: [] }).success,
    false, 'TYPE_ANSWER needs an accepted answer');

  assert.equal(question.safeParse({ ...mcq, type: 'TYPE_ANSWER', options: mcq.options,
    acceptedAnswers: ['4'] }).success, false, 'TYPE_ANSWER cannot have options');

  assert.equal(question.safeParse({ ...mcq, options: [
    { id: 'a', text: '4', isCorrect: true },
    { id: 'a', text: '3', isCorrect: false }
  ] }).success, false, 'option ids must be unique');

  assert.equal(question.safeParse({ ...mcq, type: 'TRUE_FALSE', options: [
    ...mcq.options, { id: 'c', text: '5', isCorrect: false }
  ] }).success, false, 'TRUE_FALSE needs exactly two options');
});

test('points multiplier follows the question type', () => {
  assert.equal(question.safeParse({ ...mcq, pointsMultiplier: 0 }).success, false,
    'non-poll questions cannot score zero');
  assert.equal(question.safeParse({ ...mcq, pointsMultiplier: 2 }).success, true);
  assert.equal(question.safeParse({ ...mcq, type: 'POLL', pointsMultiplier: 1, options: [
    { id: 'a', text: 'A', isCorrect: false },
    { id: 'b', text: 'B', isCorrect: false }
  ] }).success, false, 'poll questions must score zero');
});

test('time limit is bounded and quiz defaults are applied', () => {
  assert.equal(question.safeParse({ ...mcq, timeLimitSec: 4 }).success, false);
  assert.equal(question.safeParse({ ...mcq, timeLimitSec: 121 }).success, false);
  assert.equal(question.safeParse({ ...mcq, timeLimitSec: 120 }).success, true);

  const parsed = quiz.parse({ title: 'Operating Systems' });
  assert.equal(parsed.visibility, 'PRIVATE');
  assert.equal(parsed.description, '');
  assert.deepEqual(parsed.questions, []);
});
