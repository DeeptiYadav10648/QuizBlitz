> For the build-first evaluator workflow, see [Evaluation runbook](docs/evaluation.md), [System design](docs/system-design.md), and [Setup guide](SETUP.md).

# QuizBlitz — Live Quiz Arena

**Live App:** https://quizblitz-h7pn.onrender.com/

> **A real-time multiplayer quiz platform supporting 300+ concurrent players per room with AI-powered topic & PDF question generation, dual UI themes, server-authoritative scoring, and live analytics.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%2F%208.0-4EA94B?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://reactjs.org/)
[![Socket.io](https://img.shields.io/badge/Socket.io-4.8-black?logo=socket.io)](https://socket.io/)

---

## Table of Contents

- [Live Deployment](#-live-deployment)
- [Features](#-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [Project Structure](#-project-structure)
- [API Documentation](#-api-documentation)
- [WebSocket Events](#-websocket-events)
- [Testing & Verification](#-testing--verification)
- [Deployment](#-deployment)
- [License](#-license)

---

## Live Deployment

- **Live Website:** [https://quizblitz-h7pn.onrender.com/](https://quizblitz-h7pn.onrender.com/)
- **Health Endpoints:** `/api/v1/health/live` and `/api/v1/health/ready`
- **Hosting:** Single-origin Node.js + Vite SPA deployment on Render (`render.yaml`) backed by MongoDB Atlas, Cloudinary, and Gemini OpenAI-compatible AI API. *(Free-tier Render instances spin down when idle and wake up in ~30–50 seconds on the first request.)*

---

## Features

### Quiz Builder & Management
- **5 Question Types:**
  - `MCQ` — Single-choice multiple choice (2–4 options)
  - `MULTI` — Multi-select with partial credit `(correctChosen - wrongChosen) / totalCorrect`
  - `TRUE_FALSE` — Binary choice
  - `TYPE_ANSWER` — Case-insensitive short answer with accepted variants
  - `POLL` — Unscored audience poll (`0x` points)
- **Drag-and-Drop Reordering:** Reorder questions smoothly with `@dnd-kit`.
- **Optimistic Revision Control:** `PATCH /api/v1/quizzes/:id` enforces `ETag` + `If-Match` headers (`412 STALE_REVISION`) to prevent overwriting concurrent edits.
- **Image Uploads:** Upload quiz covers and question images (JPEG/PNG/WebP up to 5 MB) directly via Cloudinary (`POST /api/v1/uploads/images`).
- **Configurable Timing & Points:** `5–120s` per question and `0x`, `1x`, or `2x` point multipliers.
- **Public Library & Duplication:** Share quizzes as `PUBLIC`, search/filter the public library by subject/title, and duplicate quizzes into your own workspace.

### AI-Powered Question Generation
- **Topic/Notes & PDF Extraction:** Generate drafts from typed notes or uploaded text-based PDFs (up to 10 MB, extracts up to `12,000` characters across the first 40 pages via `pdf-parse`).
- **Smart PDF Validation & Scanned-PDF Guard:** Client-side + server-side MIME/magic-header (`%PDF-`) checks; disables synthetic page markers so scanned/image-only PDFs accurately return `422 PDF_NO_TEXT`.
- **Validated & Normalized JSON:** Zod schema validation with LLM output normalization, partial-draft tolerance, and fallback-model failover.
- **Review, Reopen & Regenerate:** Approve individual or all drafts, regenerate single questions in place (`POST /api/v1/ai/jobs/:id/regenerate`), and reopen previous completed AI jobs (`GET /api/v1/ai/jobs`).

### Live Gameplay & Themes
- **Dual UI Themes (`Classic` & `Arcade`):** Switch between the polished Arcade dark-neon arena theme and Classic theme, with 3D-styled landing (`Deepti`, `Darshit`, `Dhruv`), auth screens, animated mascot, sound effects, and confetti podium.
- **6-Digit PIN & QR Join:** Hosts launch games (`Idempotency-Key` safe, max 5 active games per host); players join anonymously with a nickname and avatar (`bolt`, `comet`, `orbit`, `ghost`).
- **Host Controls & Projector Mode Toggle:**
  - Toggle **`ProjectorOnly`** at quiz launch and live inside the `LOBBY` (`host:projector-mode`) to either keep question/option text exclusively on the host projector screen or display full questions on players' devices for remote play.
  - Lock/unlock lobby, kick or rename players, pause/resume active questions, skip timer, or end game early.
- **Server-Driven Phases:** `LOBBY` → `QUESTION` → `REVEAL` → `LEADERBOARD` → `PODIUM` (`ENDED`), plus auto-reveal when all connected players answer.
- **Resilient Reconnection:** Players rejoin seamlessly with their SHA-256 hashed `playerToken`; games auto-pause (`HOST_DISCONNECTED`) if a host drops and resume automatically when they reconnect.

### Server-Authoritative Scoring & Analytics
- **Fair Timing & Latency Compensation:** Uses monotonic `performance.now()` timing on the server, periodic `latency:probe` RTT sampling (5-sample window capped at 500 ms), and a configurable grace period (`ANSWER_GRACE_MS=500`).
- **Speed + Streak Bonuses:** Rewards faster answers and consecutive correct streaks.
- **Post-Game Reports & CSV Export:** Summary KPIs, per-question distribution & hardest questions, sortable/paginated player rankings, and full-game CSV export (`/api/v1/games/:id/report.csv`).

### Security, Admin & Observability
- **Auth & Instant Revocation:** `bcrypt` (cost `12`) password hashing, 8-hour `HS256` JWTs paired with a MongoDB `sessions` collection (`TTL` expiry) for instant revocation on logout or admin user deactivation/demotion.
- **Distributed Rate Limiting & Proxy Support:** MongoDB-backed atomic rate limit store (`mongoRateLimitStore`) with `TRUST_PROXY` (`login`: 5/15m, `register`: 3/60m, `join`: 340/1m for 300-student classrooms behind shared Wi-Fi, `ai`: 10/1m per user, `media`: 30/1m), plus Socket.IO per-event throttling.
- **Admin Dashboard (`/admin`):** Manage users (`HOST` / `ADMIN`, activate/deactivate), moderate public quizzes (`APPROVED` / `FLAGGED` / `REMOVED`), and view live platform metrics (`GET /api/v1/admin/metrics`).
- **Secret-Safe Diagnostics (`LOG_REQUESTS`):** Logs `[BOOT]`, `[HTTP]`, `[WS]`, `[MEDIA]`, and `[AI]` events without printing secrets, query parameters, or noisy healthy probes.

---

## Architecture

```text
  [Host / Projector]     [Up to 300 Players / Game]     [Admin]
          │                         │                       │
          └──────────── HTTPS + WebSockets (WSS) ───────────┘
                                    │
                       [Render Reverse Proxy / TLS]
                         (X-Forwarded-For / /ready)
                                    │
              ┌─────────────────────▼──────────────────────┐
              │       QuizBlitz Node.js Server             │
              │                                            │
              │  • Express 5 REST (/api/v1/*) + Static SPA │
              │  • Helmet CSP, CORS, Multer (in-memory)    │
              │  • Auth + RBAC (JWT + Session DB check)    │
              │  • Socket.IO Server (rooms: host/players)  │
              │  • GameService (RAM Maps + Monotonic Clock)│
              └──────┬───────────────┬──────────────┬──────┘
                     │               │              │
         ┌───────────▼──┐     ┌──────▼──────┐  ┌────▼──────────────┐
         │ MongoDB Atlas│     │ Cloudinary  │  │ Gemini OpenAI API │
         │ (Users, Auth │     │ (Cover/Q    │  │ (PDF/Topic →      │
         │  Quizzes,    │     │  Image CDN) │  │  Validated JSON)  │
         │  Games,      │     └─────────────┘  └───────────────────┘
         │  Players,    │
         │  Rounds,     │
         │  RateLimits) │
         └──────────────┘
```

---

## Tech Stack

- **Frontend:** React 18, Vite 6, React Router 7, Tailwind CSS, Framer Motion, `@dnd-kit`, Recharts, Lucide React, `qrcode.react`, `canvas-confetti`, `react-hot-toast`, Axios, `socket.io-client`
- **Backend:** Node.js 22+, Express 5, Socket.IO 4.8, official MongoDB Node driver (`mongodb`), Zod 4, `bcryptjs`, `jsonwebtoken`, Helmet, CORS, `express-rate-limit`, Multer, `pdf-parse`, Cloudinary SDK
- **Quality & Testing:** ESLint 9, Prettier 3, Node built-in test runner (`node --test`), Vitest 5 + Testing Library, GitHub Actions CI (`.github/workflows/ci.yml`)
- **Deployment:** Render Blueprint (`render.yaml`), Docker (`Dockerfile`, `compose.yml`), MongoDB Atlas

---

## Getting Started

### Prerequisites
- Node.js `>= 22`
- MongoDB (local Docker `mongo:8.0`, local service, or MongoDB Atlas)

### Installation & Local Development

```sh
npm ci
npm run setup
```

Create `server/.env` from [server/.env.example](server/.env.example) (at minimum set `MONGO_URI` and a `32+` char `JWT_SECRET`, plus optional `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `CLOUDINARY_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`).

```sh
npm run dev
```

- **Frontend (Vite):** http://localhost:5173
- **Backend (Express + Socket.IO):** http://localhost:5000
- **Readiness Check:** http://localhost:5000/api/v1/health/ready
- **Optional Seeded Demo:** `npm run demo`

### Root Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Run backend and frontend dev servers concurrently |
| `npm run build` | Syntax-check/copy backend to `server/dist` and build frontend to `client/dist` |
| `npm start` | Start production server (`server/dist/server.js`) |
| `npm test` | Run all server (`node --test`) and client (`vitest`) tests |
| `npm run lint` | Run ESLint across `server` and `client` |
| `npm run format:check` | Verify Prettier formatting across config & manifest files |
| `npm run demo` | Run seeded demo helper script |

---

## Project Structure

```text
QuizBlitz/
├── client/
│   ├── src/
│   │   ├── pages/                 # Landing, Join, Play, Login, Register, Library, Admin, NotFound
│   │   │   └── host/              # Quizzes, QuizBuilder, HostGame, GameHistory, Report
│   │   ├── components/            # Auth, Builder (AIGenerateDrawer, QuestionEditor/List), Common, Game
│   │   ├── themes/                # Classic & Arcade theme entrypoints, components & styles
│   │   ├── contexts/              # AuthContext.jsx
│   │   ├── hooks/                 # useAuth.js, useCountdown.js, useSocket.js
│   │   ├── services/              # api.js, authService.js, quizService.js, gameService.js, adminService.js
│   │   ├── utils/                 # aiDrawerHelpers.js, colors.js, soundEffects.js
│   │   └── __tests__/             # Vitest component & flow specs
│   ├── vite.config.js
│   └── vitest.config.js
├── server/
│   ├── src/
│   │   ├── server.js              # Env Zod validation, Mongo connect, bootstrap, graceful shutdown
│   │   ├── app.js                 # Express + Socket.IO wiring, Helmet CSP, CORS, request logger, SPA fallback
│   │   ├── api.js                 # /api/v1 REST endpoints, rate limiters, Multer uploads, errorHandler
│   │   ├── auth.js                # bcrypt, HS256 JWT + MongoDB session store, admin bootstrap
│   │   ├── contracts.js           # Shared Zod schemas (question, quiz, answerInput, ApiError)
│   │   ├── game.js                # GameService & LiveGame state machine, monotonic clock, RTT & grace window
│   │   ├── realtime.js            # Socket.IO handlers, idempotency, latency probes, host commands
│   │   ├── scoring.js             # Speed, streak, partial credit & RTT compensation formulas
│   │   ├── integrations.js        # PDF extraction (pdf-parse), AI generation/regeneration, Cloudinary upload
│   │   ├── rate-limit.js          # Atomic MongoDB TTL rate-limit store
│   │   ├── reports.js             # Game analytics aggregation & CSV export
│   │   └── storage.js             # Index initialization, interrupted-game recovery, gameRepository
│   ├── scripts/                   # build.js, demo.js, load-game.js
│   └── test/                      # ai, api, live-game, quiz-api, quiz-contracts, reports, task-a-auth tests
├── docs/                          # evaluation.md, system-design.md, team-b-implementation.md
├── .github/workflows/ci.yml       # Lint, Prettier check, server & client tests + builds
├── render.yaml                    # Free-tier Render Blueprint
├── Dockerfile & compose.yml       # Container build and local Mongo + app compose
└── package.json                   # Workspace scripts
```

---

## API Documentation

Base URL: `/api/v1`

### Health & System
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/health/live` | Public | Process liveness probe |
| `GET` | `/health/ready` | Public | Express + MongoDB Atlas readiness check |

### Authentication
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/auth/register` | Public | Register host account and create session |
| `POST` | `/auth/login` | Public | Login and receive 8h JWT + session |
| `POST` | `/auth/logout` | Auth | Revoke current MongoDB session |
| `GET` | `/auth/me` | Auth | Return authenticated user profile |

### Quizzes, Library & Uploads
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/quizzes` | Host | List own quizzes (filter by visibility, subject, search, sort) |
| `POST` | `/quizzes` | Host | Create quiz (returns `ETag`) |
| `GET` | `/quizzes/:id` | Owner | Fetch quiz details with play stats & `ETag` |
| `PATCH` | `/quizzes/:id` | Owner | Update quiz (enforces `If-Match` `ETag` revision check) |
| `DELETE` | `/quizzes/:id` | Owner | Delete quiz |
| `POST` | `/quizzes/:id/duplicate` | Host | Duplicate own or approved public quiz |
| `GET` | `/library` | Host | Search/filter public quiz library |
| `GET` | `/library/:id` | Host | Fetch public quiz summary |
| `POST` | `/uploads/images` | Host | Upload question/cover image (`image` field, max 5 MB) to Cloudinary |

### AI Generation
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/ai/generate` | Host | Generate drafts from `topic` or `pdf` (`multipart/form-data`, max 10 MB PDF) |
| `GET` | `/ai/jobs` | Host | List recent AI generation jobs |
| `GET` | `/ai/jobs/:id` | Owner | Load saved AI job drafts |
| `POST` | `/ai/jobs/:id/regenerate` | Owner | Regenerate a specific draft question from retained source text |

### Games & Reports
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/games` | Host | Launch live room (`{ quizId, projectorOnly? }`, `Idempotency-Key` supported) → `{ gameId, pin }` |
| `POST` | `/games/:pin/join` | Public | Join active lobby (`{ nickname, avatar? }`) → `{ playerId, playerToken, ... }` |
| `GET` | `/games` | Host | List hosted games (`ACTIVE`, `ENDED`, `INTERRUPTED`) |
| `GET` | `/games/:id` | Owner | Get game metadata |
| `GET` | `/games/:id/report` | Owner | Get full or paginated report analytics JSON |
| `GET` | `/games/:id/report.csv` | Owner | Download full game CSV report |

### Admin
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/admin/users` | Admin | List/filter users |
| `PATCH` | `/admin/users/:id` | Admin | Update `role` or `isActive` (revokes active sessions & sockets) |
| `GET` | `/admin/moderation` | Admin | List public quizzes for moderation |
| `PATCH` | `/admin/quizzes/:id/moderation` | Admin | Set moderation status (`APPROVED`, `FLAGGED`, `REMOVED`) |
| `GET` | `/admin/metrics` | Admin | View live active game and online player counts |

---

## WebSocket Events

### Player ↔ Server
| Direction | Event | Description |
|-----------|-------|-------------|
| Player → Server | `player:connect` | Authenticate with `{ pin, playerToken }` and sync state |
| Player → Server | `answer:submit` | Submit `{ questionIndex, optionIds / text, clientElapsedMs }` |
| Player ↔ Server | `game:sync` / `ping` / `pong` | Sync current snapshot and measure RTT |
| Server → Player | `game:state`, `question:show`, `answer:ack`, `answer:result`, `question:reveal`, `leaderboard`, `game:podium`, `final:rank`, `kicked`, `latency:probe` | Authoritative gameplay & scoring updates |

### Host ↔ Server
| Direction | Event | Description |
|-----------|-------|-------------|
| Host → Server | `host:authenticate` | Bind host socket with `{ gameId, token }` |
| Host → Server | `host:start`, `host:next`, `host:skip`, `host:end`, `host:pause`, `host:resume` | Phase commands (supports `requestId` + `expectedStateVersion`) |
| Host → Server | `host:lock-lobby`, `host:projector-mode`, `host:kick`, `host:rename` | Lobby moderation and live `projectorOnly` toggle |
| Server → Host | `game:state`, `lobby:players`, `answer:count`, `game:paused`, `game:resumed` | Real-time room updates |

---

## Testing & Verification

```sh
# Lint & formatting
npm run lint
npm run format:check

# Unit & integration test suites (33 server tests, 16 client tests)
npm test

# Optional 300-player Socket.IO load test
$env:QUIZBLITZ_SOCKET_LOAD="1"; npm --prefix server test; Remove-Item Env:QUIZBLITZ_SOCKET_LOAD

# Production build & audit
npm run build
npm audit && npm --prefix server audit && npm --prefix client audit
```

---

## Deployment

### Render Blueprint (Single-Origin Production)
This repo includes [render.yaml](render.yaml) configured for Render’s free Node web service:
- **Build Command:** `npm ci && npm run setup && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/v1/health/ready`
- **Key Environment Variables:** `MONGO_URI`, `JWT_SECRET` (auto-generated in Blueprint), `TRUST_PROXY=true`, `PROJECTOR_ONLY_QUESTIONS=true`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `CLOUDINARY_URL`, and optional `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Render automatically supplies `RENDER_EXTERNAL_URL` so single-origin CORS/Socket.IO match without extra frontend env vars.

### Docker / Separate Frontend
- **Docker:** Build and run locally via `docker compose up --build` ([Dockerfile](Dockerfile), [compose.yml](compose.yml)).
- **Separate Frontend Hosting:** Deploy `client/dist` with SPA fallback routing, set `VITE_API_URL` and `VITE_SOCKET_URL` at build time, and set backend `CLIENT_URL` to the exact frontend origin.

---

## License

This project is licensed under the **MIT License**. See [LICENSE](LICENSE) for details.
