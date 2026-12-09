# QuizBlitz system design

## Product and experience

QuizBlitz runs one real-time quiz for a host and up to 300 players. The host creates a quiz, starts a lobby, and shares a six-digit PIN or QR code. Players use a browser on their phones to join, answer, and see personal results. The host controls question progression and saves a report.

The cartoon game-show theme uses a floating robot mascot, dimensional cards and answer buttons, a spotlight background, and a raised podium. Players get a prominent game-code field and large answer targets. Projectors show the PIN, QR code, question, timer, and aggregate progress. Reduced-motion preferences disable decorative floating and phase transforms. The mascot uses CSS, so it adds no image download or 3D runtime.

## System boundary

```mermaid
flowchart LR
    H["React host and projector"]
    P["React player"]
    A["React admin"]
    API["Express REST API"]
    Socket["Socket.IO gateway"]
    Engine["In-memory game engine"]
    Mongo[("MongoDB")]
    AI["AI generation and PDF parsing"]
    Media["Cloudinary"]
    H <-->|Auth, quizzes, launch, reports| API
    P -->|PIN and nickname| API
    A <-->|Members, moderation and metrics| API
    H <-->|Controls and projector events| Socket
    P <-->|Submit, sync, personal results| Socket
    Socket <--> Engine
    API -->|Create and join| Engine
    API <--> Mongo
    Engine -->|Metadata, completed rounds and final rankings| Mongo
    API <-.-> AI
    API <-.-> Media
```

| Layer | Ownership and integration point |
|---|---|
| React/Vite | Route-level screens, reconnect prompts, accessible inputs, reduced motion and display-only countdowns. See `client/src/pages` and `client/src/hooks`. |
| Express REST | Session authentication, quiz/AI APIs, game launch and join, reports and admin. Versioned under `/api/v1`. |
| Socket.IO | Authenticate host and game ownership, bind opaque player token, route room and private messages, and acknowledge commands. |
| Game engine | Own phase transitions, monotonic deadlines, answers, scoring, streaks, rank and live reconnect data. |
| MongoDB | Persist accounts, sessions, quiz definitions, immutable game quiz snapshots, players, round outcomes and AI draft jobs. |

## Live round lifecycle

```mermaid
stateDiagram-v2
    [*] --> LOBBY: Host launches a quiz
    LOBBY --> QUESTION: Host starts with a connected player
    QUESTION --> REVEAL: Deadline, skip, or all connected players answered
    REVEAL --> LEADERBOARD: Intermediate round
    LEADERBOARD --> QUESTION: Next round
    REVEAL --> PODIUM: Host advances final round
    PODIUM --> ENDED: Final rankings persisted
    ENDED --> [*]
```

1. **Launch and join.** The backend authorizes the quiz owner and snapshots the validated quiz. An active-only unique MongoDB index reserves the random PIN. The engine reserves normalized nicknames, enforces capacity and returns a game-scoped opaque token, which is hashed for persistence.
2. **Connect.** The host calls `host:authenticate` with the game ID and JWT. Players call `player:connect` with the PIN and token. The server binds the authenticated identity to the socket and returns a role-specific snapshot.
3. **Answer.** The browser renders the server deadline and sends the round index with selected options or text. The engine enforces eligibility, phase, server receive time and answer shape. The first valid submission wins. Exact retries return the same accepted state. A player cannot see correctness, points or streak changes before reveal.
4. **Reveal.** The engine calculates the distribution and publishes correctness and score privately. A round is upserted in one database write. The leaderboard is a shared top-five view. The podium publishes the top three and each player's own rank.
5. **Finalize.** A separate host action writes final rankings and marks the game ended, releases the PIN and makes the JSON and CSV report available. The podium stays available for retry if final persistence fails.

Host disconnect pauses the clock and permits a 60-second reconnect window. Player reconnect restores the round, submission status and score. Browser timers are presentational. The grace window and bounded server-measured RTT correction are both computed on the server.

## Interface and data contracts

| Flow | REST and Socket.IO entry points |
|---|---|
| Identity | `POST /auth/register`, `/auth/login`, `/auth/logout`; `GET /auth/me` |
| Build | Quiz CRUD and duplicate under `/quizzes`; AI draft generation and draft lookup; image upload and public quiz library |
| Enter | `POST /games` and `POST /games/:pin/join`; `host:authenticate`, `player:connect`, `game:sync` |
| Play | `host:start`, `host:next`, `host:skip`, `host:lock-lobby`, `host:kick`, `host:rename`, `host:pause`, `host:resume`, `host:end`; `answer:submit` |
| Observe | `game:state`, `question:show`, `answer:count`, `question:reveal`, private `answer:result`, `leaderboard`, `game:podium`, private `final:rank` |
| Review | Game history, `GET /games/:id/report`, `GET /games/:id/report.csv`; owner authorization and completion required |

The game record identifies the source quiz and host and stores the immutable quiz snapshot. A player record belongs to exactly one game and holds its token hash and final score. A round upsert uses the unique `(gameId, index)` key. Keeping answers in separate round documents bounds game-document growth and supports retry without duplicating outcomes.

## Security and deployment

- Check host role, ownership and current session on controls. Validate game, round, option IDs and payload sizes on submission. Apply HTTP rate limits, socket throttles and configured origin checks. Only sanitized question shapes leave the engine before reveal.
- Apply per-game capacity, per-host active-game limits and lobby expiration. Keep personally scoped results in private rooms. Logs and browser screens should omit tokens and answer keys before they are released for the round.
- Deploy HTTPS static hosting for the frontend, one Node/Socket.IO instance for the live backend, and MongoDB for persistence. Configure explicit frontend API/socket URLs and the corresponding backend origin. Keep credentials in environment variables. Use readiness probes and monitor rejected joins, ack latency, reconnect rates and failed round/final writes.

## Scaling and recovery

The 300-player path keeps token, nickname, and outstanding-answer lookups in memory. Accepting an answer does not call MongoDB. The projector roster and answer counter are coalesced at 500 ms. Fan-out delivers one shared message per phase and private results only to their recipients. Measure p95 join latency and last-second acknowledgement latency using `server/scripts/load-game.js`.

The current live state belongs to one process. A process restart marks unfinished games interrupted and frees their PINs. For multiple instances, the proposed design uses a shared Socket.IO adapter, a single leased owner per game, and durable phase/answer checkpoints keyed by game and round. Design owner failover and idempotent writes together before adding replicas. The adapter handles fan-out but game ownership still controls timers and scoring.
