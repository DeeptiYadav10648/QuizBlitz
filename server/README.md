# QuizBlitz backend

Run with Node.js 22.12 or later and a MongoDB instance. From this directory, run `npm ci`, copy `.env.example` to `.env`, set `MONGO_URI` and a random `JWT_SECRET` of at least 32 characters, then run `npm run dev`. The API listens on `http://localhost:5000/api/v1` by default. Configure admin credentials for first-time bootstrap, AI credentials for question drafting, and Cloudinary for image uploads.

## System design

| Layer | Responsibility |
|---|---|
| `app.js` / `server.js` | HTTP and Socket.IO setup, configuration, database bootstrapping and process lifecycle |
| `api.js`, `auth.js`, `contracts.js` | REST routing, session-backed bearer JWT, owner and role checks, shared input and question schemas |
| `game.js` | Single-process game registry, phase transitions, server timing, scoring, idempotent answers and reconnect state |
| `realtime.js` | Host authentication, anonymous player binding, game/host/player rooms, command acknowledgement and RTT measurement |
| `storage.js`, `reports.js` | Active PIN constraint, immutable quiz snapshots, round batch persistence, finalization, JSON reporting and CSV |
| `integrations.js` | PDF extraction, provider draft generation and validation, image upload |

A host creates a quiz and starts a game using REST. Players join by PIN through REST and use the returned token to bind a Socket.IO session. The host binds via `host:authenticate`. The engine emits sanitized round questions and accepts one answer per player and round. Reveal writes the round to MongoDB. The final transition publishes the podium and exposes the report after all round and ranking writes finish.

Quiz lists support `search` across title and subject, exact `subject`, `visibility`, and `sort` (`createdAt`, `updatedAt`, `title`, optionally prefixed with `-`). Every quiz response carries a revision `ETag`; send it as `If-Match` on `PATCH` to protect builder autosave. AI generation validates each provider question, returns `{requestedCount, returnedCount, partial}`, and reports unusable provider output as `AI_INVALID_OUTPUT` instead of failing silently. A generated draft can be replaced in place with `POST /ai/jobs/:id/regenerate`.

### Task C live-game flow

1. Launch reserves a unique active PIN in MongoDB and snapshots the quiz. Join reserves a case-insensitive nickname within that game and issues an opaque token. MongoDB stores its hash.
2. Host controls are reauthorized against the host's JWT session. Players attach using their game-scoped token. Socket rooms distinguish public phases, projector updates and private results.
3. The engine owns one monotonic deadline per round, including pause time and network grace. The first valid response is final. Exact retries acknowledge the stored response, and changed retries return `ALREADY_ANSWERED`.
4. The answer path uses in-memory maps and a set of connected players who still need to answer. It sends no MongoDB writes. Use a Socket.IO acknowledgement callback for `answer:submit` or listen for `answer:ack` when submitting without a callback. Score and streak are published at reveal, including on reconnect snapshots. Host rosters and counts are batched at 500 ms; results go only to their player room.
5. Reveal upserts a single round document. Final-question reveal advances to the podium. A separate host action writes final rankings and opens the report. Late failures leave the podium available for a save retry.

### Task C verification

- Run `npm test` for REST contracts and a three-player Socket.IO flow with a database substitute. Set `QUIZBLITZ_SOCKET_LOAD=1` to exercise 300 local socket clients against that same harness.
- Run `node scripts/load-game.js` against a running backend with `LOAD_HOST_TOKEN` and `LOAD_QUIZ_ID` for a dedicated test quiz. Optional settings are `LOAD_SERVER_URL` and `LOAD_PLAYERS`. This runs actual REST joins, sends a last-second answer burst for each round, checks that the report is available and reports p95 join and acknowledgement latency.
- For physical phones, serve the frontend on a reachable network interface, configure its API/socket address and set backend `CLIENT_URL` to the exact frontend origin. With three phones, verify PIN/QR, player refresh during a question, host disconnect/resume, early reveal and report access after saving the podium.

## Implemented scope

The PS04 REST routes and Devang's Socket.IO events are the baseline. `team.docs` lists the full contract and proposal history. This implementation adds health checks, quiz revisions, image upload, AI job lookup, game history, admin moderation updates, state sync, host pause/resume and rename, and server-initiated RTT probes. Host command acknowledgements use `{success,data}` or `{success:false,error:{code}}`. Private results use `answer:result` and `final:rank`. Leaderboard, podium and lobby events carry arrays.

AI draft generation currently runs synchronously from the client's perspective. Refresh tokens, Redis, durable active-game recovery and the PS bonus game modes are future work. Deploy one backend process per database. Startup marks unfinished games interrupted, so a process restart ends active sessions. Mobile or host socket reconnects recover while that process is live. Verify 300-player targets against the target deployment before relying on them.
