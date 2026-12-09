# PS04 evaluation runbook

## Build and run before Atlas is configured

Use Node.js 22.12 or newer. From the project root:

```sh
npm ci
npm run setup
npm run build
npm test
npm run demo
```

The root build checks and packages server JavaScript into `server/dist`, then builds the client into `client/dist`. You can also build either package with `npm --prefix server run build` or `npm --prefix client run build`. The demo serves that production build and Socket.IO together at `http://127.0.0.1:5080`. Use `DEMO_PORT` to change the port. For a same-Wi-Fi demo on Windows, run `$env:DEMO_LAN_IP = "192.168.1.13"` with your laptop IPv4, then `npm run demo`. Open the printed LAN URL on the host laptop so the game QR code uses that address. Phones on the same network can open the same URL. If Windows Firewall blocks it, allow inbound TCP on the selected port for the Private profile. It launches a real temporary MongoDB database and seeds six quizzes across two hosts and three sample reports. The first demo run may download a MongoDB binary. Set `MONGOMS_SYSTEM_BINARY` to use a compatible installed binary. Demo data is temporary.

| Demo login | Value |
|---|---|
| Email | `host@quizblitz.test` |
| Second host | `host2@quizblitz.test` |
| Admin | `admin@quizblitz.test` |
| Passwords | Generated at startup and printed in the local demo terminal |

The demo verifies admin login and access to the admin metrics API before printing the credentials. For an evaluator running with a persistent database, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` and verify the account can open the Admin page after sign-in. Demo passwords are generated separately from persistent-server credentials.

The demo uses a small profanity blocklist. Set `BLOCKED_NICKNAMES` in `server/.env` to override it or to configure the persistent server. Entries are comma-separated, case-insensitive substrings. Try joining twice with the same nickname and use one of the suggested alternatives.

Run `npm run lint` to check client and server source, and `npm run format:check` to check shared configuration. CI runs both commands.

For persistent local or hosted MongoDB, copy `server/.env.example` to `server/.env` and set `MONGO_URI`, `MONGO_DB`, and a random `JWT_SECRET`. Set `CLIENT_URL` to the exact public frontend origin. Use `npm start` after building. It serves both packages on the configured `HOST` and `PORT` when `client/dist` is present. A separate frontend deployment can set `VITE_API_URL` and `VITE_SOCKET_URL` before building; leave the client environment unset for single-origin hosting.

The dev command starts the source backend and Vite independently. For public testing, deploy with persistent MongoDB and your own host account. The loopback demo uses disposable credentials and ephemeral data. AI generation requires `AI_API_KEY` and `AI_MODEL`; optional image uploads use `CLOUDINARY_URL`. Keep credentials outside Git.

## Check in order

| Owner/scope | What to verify |
|---|---|
| Shared build | Start the production server. Request `/`, refresh a client route, and check `GET /api/v1/health/live` and `GET /api/v1/health/ready`. Unknown API paths should return JSON 404. |
| A integration | Sign in as a host and check the authenticated `GET /api/v1/auth/me` contract. Anonymous hosting and access to other hosts' games should fail. |
| B integration | Create and edit a quiz, paginate `GET /api/v1/quizzes?page=1&limit=20`, and check topic/PDF generation and draft review. The integration tests use provider fixtures. Use an AI key for a real provider call. |
| C | Host Space Dash, join by PIN in a separate browser tab, submit one answer, refresh the player mid-question, disconnect/reconnect the host, and check reveal, podium and finalization. |
| D | Check scoring and latency compensation, then compare report totals and the complete CSV. Request `GET /api/v1/games/:id/report?page=1&limit=20&sort=-score` for page one; summary and question totals span the entire game. |
| E integration | Verify the arena and report render at phone and projector sizes. Visual feature ownership stays with Team E. |
| Scale | Run `server/scripts/load-game.js` with `LOAD_SERVER_URL`, `LOAD_HOST_TOKEN` and `LOAD_QUIZ_ID`. It reports join p95, acknowledgement p95 and dropped/rejected answers. For a disposable smoke run, set `DEMO_LOAD=1` and run `npm run demo` after building. The demo supplies its short-lived host token and seeded quiz ID and exits with the load test result. |

The server remains a single active game owner. Multiple instance failover and recovery after a process restart remain design items. See [system design](system-design.md) for the persistence and scaling boundaries.

## Verified locally

Run `npm test` for the current automated test totals. The production demo served the compiled UI, client deep links, and the JSON API. A 300-player test against temporary MongoDB acknowledged all 300 last-second answers. Individual join latency was 829 ms p95, the full join batch took 5.225 s, and acknowledgement latency was 173 ms p95. Report pagination retained the game totals and CSV included all 300 players. These timings measure the single-machine demo.

The PS04 PDF passed real text extraction and draft validation with a test provider response. Live outbound AI, Cloudinary, Atlas, and public deployment remain environment-dependent checks.

## Demo recording sequence

1. Create a quiz from a topic in the AI drawer, review the drafts, and save. See [sample inputs](../PROMPTS.md).
2. Host the quiz and show three players joining from phones using the PIN or QR code. Use a deployment URL reachable from those phones.
3. Play a round, refresh a player's browser mid-game, and show that the player rejoins with their nickname and score.
4. Show results, the leaderboard and the podium. Open the completed report, sort the player table, and download the CSV.

## Player phones and quiz integrity

Projector-only mode is enabled by default. During a question, the authenticated host receives the prompt, media and choice text. Player devices receive the timer, question type and numbered choice identifiers. Those identifiers map to shapes on the phone and contain no answer text. The same rule applies on reconnect. Use `PROJECTOR_ONLY_QUESTIONS=false` for remote games where everyone needs to read the question on their own device.

Web apps cannot prevent operating-system screenshots, camera photos or Lens on another device. Projector-only mode limits what a screenshot of the player controller contains during the question.

GitHub Actions installs from locked dependencies and runs the server and client tests and production builds independently. The default CI pipeline uses test doubles and needs no API or database credentials. Run the documented MongoDB and load checks separately for deployment verification.

AI jobs, including extracted source text and generated drafts, expire seven days after creation via MongoDB TTL. Previously generated jobs follow the same retention period.

## Container demo

Set a unique `JWT_SECRET` of at least 32 characters, then run `docker compose up --build`. The app listens on port 5080 and MongoDB uses a named volume. Set `CLIENT_URL` to the LAN origin before starting the stack when testing from phones.

The AI provider retries bounded transient failures. `AI_FALLBACK_MODEL` optionally selects an alternate model at the same provider within the shared generation deadline. The builder's Recent AI jobs list can reopen completed jobs during their retention window.

HTTP rate-limit counters are stored in MongoDB and shared by application processes connected to the same database. The AI limit is scoped to the signed-in host. Live rooms still run with a single game-engine process.
