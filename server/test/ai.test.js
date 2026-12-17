import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateDrafts, regenerateDraft } from '../src/integrations.js';
import { createFakeDb } from '../test-support/fake-db.js';

const config = { aiKey: 'test-key', aiModel: 'test-model', aiBaseUrl: 'https://ai.test/v1/' };
const draft = {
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

const response = (questions, content = JSON.stringify({ questions })) => ({
  ok: true,
  async json() {
    return {
      choices: [{ message: { content } }],
      usage: { total_tokens: 42 }
    };
  }
});

test('generates validated topic drafts from fenced JSON', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([draft],
    '```json\n' + JSON.stringify({ questions: [draft] }) + '\n```'));

  const result = await generateDrafts(db, 'host-1', {
    topic: 'Arithmetic', count: 1, types: ['MCQ'], difficulty: 'easy'
  }, undefined, config);

  assert.equal(result.requestedCount, 1);
  assert.equal(result.returnedCount, 1);
  assert.equal(result.partial, false);
  assert.equal(result.draftQuestions[0].text, draft.text);

  const job = await db.collection('aijobs').findOne({ _id: result.jobId });
  assert.equal(job.status, 'COMPLETED');
  assert.equal(job.source, 'TOPIC');
  assert.equal(job.partial, false);
  assert.equal(job.tokensUsed, 42);
});

test('returns partial drafts instead of failing when the model returns fewer', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([draft]));

  const result = await generateDrafts(db, 'host-1', {
    topic: 'Arithmetic', count: 3, types: ['MCQ']
  }, undefined, config);

  assert.equal(result.requestedCount, 3);
  assert.equal(result.returnedCount, 1);
  assert.equal(result.partial, true);
});

test('accepts comma-separated multipart question types', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([draft]));

  const result = await generateDrafts(db, 'host-1', {
    topic: 'Arithmetic', count: 1, types: 'MCQ,TRUE_FALSE'
  }, undefined, config);

  assert.equal(result.returnedCount, 1);
  assert.equal(result.partial, false);
});

test('rejects invalid JSON with a job failure record', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => response([], 'not json'));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config),
    error => error.code === 'AI_INVALID_OUTPUT' && error.status === 422
  );

  const job = await db.collection('aijobs').findOne({ status: 'FAILED' });
  assert.equal(job.error, 'AI_INVALID_OUTPUT');
});

test('rejects drafts whose type was not requested', async t => {
  const db = createFakeDb();
  const poll = {
    ...draft,
    type: 'POLL',
    pointsMultiplier: 0,
    options: [
      { id: 'a', text: 'A', isCorrect: false },
      { id: 'b', text: 'B', isCorrect: false }
    ]
  };
  t.mock.method(globalThis, 'fetch', async () => response([poll]));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config),
    error => error.code === 'AI_INVALID_OUTPUT'
  );
});

test('maps provider failures and missing configuration to API errors', async t => {
  const db = createFakeDb();
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 500 }));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config),
    error => error.code === 'AI_GENERATION_FAILED' && error.status === 502
  );

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined,
      { aiKey: '', aiModel: '', aiBaseUrl: 'https://ai.test/v1' }),
    error => error.code === 'AI_UNAVAILABLE' && error.status === 503
  );
});

test('maps exhausted OpenAI credits separately from invalid drafts and timeouts', async t => {
  const db = createFakeDb();
  const body = { topic: 'Arithmetic', count: 1, types: ['MCQ'] };
  const provider = t.mock.method(globalThis, 'fetch', async () => new Response(
    JSON.stringify({ error: { code: 'credit_balance_exhausted', message: 'Provider-only details' } }),
    { status: 429 }
  ));
  await assert.rejects(() => generateDrafts(db, 'host-1', body, undefined, config),
    error => error.status === 429 && error.code === 'AI_QUOTA_EXHAUSTED' &&
      !error.message.includes('Provider-only details'));
  assert.equal((await db.collection('aijobs').findOne({ status: 'FAILED' })).error, 'AI_QUOTA_EXHAUSTED');
  provider.mock.mockImplementation(async () => { throw new DOMException('Deadline', 'TimeoutError'); });
  await assert.rejects(() => generateDrafts(db, 'host-1', body, undefined, config),
    error => error.status === 504 && error.code === 'AI_TIMEOUT');
});

test('retries a temporary upstream outage once within the same deadline', async t => {
  const db = createFakeDb();
  const provider = t.mock.method(globalThis, 'fetch', async () => response([draft]));
  provider.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  const result = await generateDrafts(db, 'host-1', { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config);
  assert.equal(result.returnedCount, 1);
  assert.equal(provider.mock.callCount(), 2);
  assert.equal(provider.mock.calls[0].arguments[1].signal, provider.mock.calls[1].arguments[1].signal);
});

test('rejects non-PDF uploads before calling the provider', async t => {
  const db = createFakeDb();
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => response([draft]));

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { count: 1, types: ['MCQ'] },
      { mimetype: 'text/plain', buffer: Buffer.from('hello') }, config),
    error => error.code === 'UNSUPPORTED_MEDIA' && error.status === 415
  );
  assert.equal(fetchMock.mock.callCount(), 0);
});

const JOB_ID = '00000000-0000-4000-8000-000000000001';

async function completedJob(db, overrides = {}) {
  const job = {
    _id: JOB_ID,
    hostId: 'host-1',
    status: 'COMPLETED',
    source: 'TOPIC',
    sourceText: 'Arithmetic source text for regenerating a question.',
    difficulty: 'easy',
    draftQuestions: [draft],
    requestedCount: 1,
    returnedCount: 1,
    partial: false,
    ...overrides
  };
  await db.collection('aijobs').insertOne(job);
  return job;
}

test('regenerates one draft and persists the replacement', async t => {
  const db = createFakeDb();
  await completedJob(db);
  const replacement = { ...draft, text: 'What is 3 + 3?' };
  t.mock.method(globalThis, 'fetch', async () => response([replacement]));

  const result = await regenerateDraft(db, 'host-1', JOB_ID, { questionIndex: 0 }, config);

  assert.equal(result.questionIndex, 0);
  assert.equal(result.draftQuestion.text, replacement.text);
  const job = await db.collection('aijobs').findOne({ _id: JOB_ID });
  assert.equal(job.draftQuestions[0].text, replacement.text);
  assert.equal(job.regenerations, 1);
});

test('regeneration enforces ownership, indexes and retained source text', async t => {
  const db = createFakeDb();
  await completedJob(db);
  t.mock.method(globalThis, 'fetch', async () => response([draft]));

  await assert.rejects(
    () => regenerateDraft(db, 'host-2', JOB_ID, { questionIndex: 0 }, config),
    error => error.code === 'AI_JOB_NOT_FOUND' && error.status === 404
  );
  await assert.rejects(
    () => regenerateDraft(db, 'host-1', JOB_ID, { questionIndex: 4 }, config),
    error => error.code === 'AI_JOB_NOT_READY' && error.status === 409
  );

  const other = createFakeDb();
  await completedJob(other, { sourceText: '' });
  await assert.rejects(
    () => regenerateDraft(other, 'host-1', JOB_ID, { questionIndex: 0 }, config),
    error => error.code === 'AI_JOB_NOT_READY'
  );
});

test('regeneration rejects an invalid replacement type', async t => {
  const db = createFakeDb();
  await completedJob(db);
  const poll = {
    ...draft,
    type: 'POLL',
    pointsMultiplier: 0,
    options: [
      { id: 'a', text: 'A', isCorrect: false },
      { id: 'b', text: 'B', isCorrect: false }
    ]
  };
  t.mock.method(globalThis, 'fetch', async () => response([poll]));

  await assert.rejects(
    () => regenerateDraft(db, 'host-1', JOB_ID, { questionIndex: 0 }, config),
    error => error.code === 'AI_INVALID_OUTPUT' && error.status === 422
  );
});

test('recovers from a provider rate limit with a short Retry-After', async t => {
  const provider = t.mock.method(globalThis, 'fetch', async () => response([draft]));
  provider.mock.mockImplementationOnce(async () => new Response(null, {
    status: 429, headers: { 'Retry-After': '0' }
  }));
  const result = await generateDrafts(createFakeDb(), 'host-1',
    { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config);
  assert.equal(result.returnedCount, 1);
  assert.equal(provider.mock.callCount(), 2);
});

test('uses the configured alternate model when the primary model is unavailable', async t => {
  const models = [];
  t.mock.method(globalThis, 'fetch', async (_endpoint, options) => {
    const { model } = JSON.parse(options.body);
    models.push(model);
    return model === 'alternate' ? response([draft]) : new Response(null, { status: 404 });
  });
  const result = await generateDrafts(createFakeDb(), 'host-1',
    { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined,
    { ...config, aiFallbackModel: 'alternate' });
  assert.equal(result.returnedCount, 1);
  assert.deepEqual(models, [config.aiModel, 'alternate']);
});

test('retries twice on repeated transient upstream failures', async t => {
  const db = createFakeDb();
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => ++calls < 3
    ? new Response(null, { status: 503 }) : response([draft]));
  const result = await generateDrafts(db, 'host-1',
    { topic: 'Arithmetic', count: 1, types: ['MCQ'] }, undefined, config);
  assert.equal(calls, 3);
  assert.equal(result.returnedCount, 1);
});

function buildTestPdf(pageTexts) {
  const objects = [];
  const kids = [];
  const pageCount = pageTexts.length;
  const fontId = 3 + pageCount * 2;
  pageTexts.forEach((text, idx) => {
    const pageId = 3 + idx * 2;
    const contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    const escaped = text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
    const stream = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
    objects[pageId] = `${pageId} 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<</Font<</F1 ${fontId} 0 R>>>>/Contents ${contentId} 0 R>>endobj`;
    objects[contentId] = `${contentId} 0 obj<</Length ${stream.length}>>stream\n${stream}\nendstream\nendobj`;
  });
  objects[1] = '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj';
  objects[2] = `2 0 obj<</Type/Pages/Count ${pageCount}/Kids[${kids.join(' ')}]>>endobj`;
  objects[fontId] = `${fontId} 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj`;
  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i <= fontId; i++) {
    offsets[i] = Buffer.byteLength(body);
    body += objects[i] + '\n';
  }
  const xrefPos = Buffer.byteLength(body);
  body += `xref\n0 ${fontId + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontId; i++) {
    body += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  body += `trailer<</Size ${fontId + 1}/Root 1 0 R>>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(body);
}

test('rejects multi-page PDFs with no selectable text as PDF_NO_TEXT before calling provider', async t => {
  const db = createFakeDb();
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => response([draft]));
  const blankPdf = buildTestPdf(['', '', '', '']);

  await assert.rejects(
    () => generateDrafts(db, 'host-1', { count: 1, types: ['MCQ'] },
      { mimetype: 'application/pdf', originalname: 'scan.pdf', buffer: blankPdf }, config),
    error => error.code === 'PDF_NO_TEXT' && error.status === 422
  );
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('extracts PDF text across application/x-pdf and normalizes harmless LLM output quirks', async t => {
  const db = createFakeDb();
  const quirkyDraft = {
    type: 'MCQ',
    text: 'What causes mutual exclusion?',
    imageUrl: null,
    options: [
      { text: 'Non-shareable resource', isCorrect: true },
      { text: 'Preemptive scheduling', isCorrect: false }
    ],
    acceptedAnswers: null,
    timeLimitSec: 999
  };
  t.mock.method(globalThis, 'fetch', async () => response([quirkyDraft]));
  const pdfWithBom = Buffer.concat([
    Buffer.from('\uFEFF'),
    buildTestPdf(['Operating system deadlocks require mutual exclusion and circular wait conditions.'])
  ]);

  const result = await generateDrafts(db, 'host-1', { count: 1, types: ['MCQ'] },
    { mimetype: 'application/x-pdf', originalname: 'notes.pdf', buffer: pdfWithBom }, config);
  assert.equal(result.returnedCount, 1);
  assert.equal(result.draftQuestions[0].options[0].id, 'opt_1');
  assert.equal(result.draftQuestions[0].timeLimitSec, 120);
  assert.equal(result.draftQuestions[0].pointsMultiplier, 1);
});
