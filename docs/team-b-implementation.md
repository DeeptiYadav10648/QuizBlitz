# Team B — Quiz Management & AI Integration

## Delivered

### Backend

- `server/src/contracts.js`
  - Non-poll questions must use a `1x` or `2x` point multiplier; only polls may use `0x`.
  - Existing rules retained: 2–4 unique options, one correct for MCQ/TRUE_FALSE, two or more for MULTI, accepted answers for TYPE_ANSWER, 5–120 second limits.
- `server/src/api.js`
  - `GET /quizzes` supports `search` across title and subject, `subject`, `visibility`, pagination, and `createdAt`/`updatedAt`/`title` sorting.
  - New quizzes carry `updatedAt` and `timesPlayed`; duplicates reset both revision and play count.
  - `GET /library` uses the same search, subject, and sorting rules while staying limited to public, non-moderated quizzes.
- `server/src/integrations.js`
  - AI JSON is extracted safely from fenced or wrapped model output.
  - Provider questions are validated individually; invalid or unrequested types are discarded.
  - Responses return `{ jobId, draftQuestions, requestedCount, returnedCount, partial }`.
  - Unusable provider output returns `422 AI_INVALID_OUTPUT`; provider failures remain `502 AI_GENERATION_FAILED`.
  - AI job records store source, source text, difficulty, requested/returned counts, partial flag, token usage, and completion time.
  - Multipart `types` accepts JSON arrays, repeated fields, or comma-separated strings.
  - `POST /ai/jobs/:id/regenerate` replaces one draft in place using the retained source text.
- `server/src/storage.js`
  - Added indexes for quiz updates, public library filtering, and AI job history.

### Frontend alignment

The frontend PR already implements the quiz dashboard, drag-and-drop builder, question editor, and AI review drawer. Team B added the contract alignment needed by that work:

- `client/src/components/builder/AIGenerateDrawer.jsx`
  - Handles `AI_INVALID_OUTPUT`.
  - Warns when the provider returns fewer drafts than requested.
  - Regenerates an individual draft in place without shifting the server-side draft index.
- `client/src/__tests__/builder.test.jsx`
  - Covers option editing, single-correct selection, accepted-answer variants, AI draft approval, regeneration, stable draft indexes, and partial responses.

## Contracts other members rely on

| Area | Contract |
|---|---|
| Quiz snapshot | `quiz.questions[]` is copied unchanged into `game.quizSnapshot` at launch. |
| Autosave | `GET /quizzes/:id` and `PATCH /quizzes/:id` return an `ETag`; `PATCH` accepts `If-Match` and returns `412 STALE_REVISION`. |
| AI response | `POST /ai/generate` returns `jobId`, validated `draftQuestions`, `requestedCount`, `returnedCount`, and `partial`. |
| AI regeneration | `POST /ai/jobs/:id/regenerate` accepts `{questionIndex,type?}` and returns the replacement `draftQuestion`. |
| Errors | `VALIDATION_ERROR`, `QUIZ_NOT_FOUND`, `STALE_REVISION`, `AI_UNAVAILABLE`, `AI_INVALID_OUTPUT`, `AI_GENERATION_FAILED`, `PDF_NO_TEXT`, `PDF_UNREADABLE`, `UNSUPPORTED_MEDIA`. |

## Tests

```powershell
# From the repository root
npm test
npm run build
```

Current coverage for this work:

- `server/test/quiz-contracts.test.js`: validation for all five question types.
- `server/test/quiz-api.test.js`: CRUD, ownership, revisions, duplicate, library, filters.
- `server/test/ai.test.js`: valid/partial/invalid AI output, type filtering, regeneration, provider failures, PDF rejection.
- `client/src/__tests__/builder.test.jsx`: builder editing, AI review flow, and single-draft regeneration.

## Handoffs

- **Realtime/Game (C):** increment `quizzes.timesPlayed` on a successful new game launch, not on idempotent retries.
- **Reports (D):** continue reading the immutable `game.quizSnapshot`; quiz edits after launch must not change reports.
- **Frontend (E):** keep the shared `Card`, `Button`, `Modal`, and toast primitives; Team B only extends the builder components.
- **Auth (A):** builder routes remain behind the authenticated host route guard.

## Remaining / out of scope

- Asynchronous AI jobs and job listing.
- Seed data for demo quizzes and finished games.
- 300-player load test.
- Redis hot state and refresh tokens.
