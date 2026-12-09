> For the build-first evaluator workflow, see [Evaluation runbook](docs/evaluation.md) and [System design](docs/system-design.md).

# QuizBlitz — Live Quiz Arena

> **A real-time multiplayer quiz platform supporting 300+ concurrent players with AI-powered question generation, server-authoritative scoring, and live leaderboards.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![React](https://img.shields.io/badge/React-18+-61DAFB?logo=react&logoColor=white)](https://reactjs.org/)
[![Socket.io](https://img.shields.io/badge/Socket.io-black?logo=socket.io)](https://socket.io/)

---

## 📋 Table of Contents

- [About](#about)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running Locally](#running-locally)
- [Project Structure](#project-structure)
- [API Documentation](#api-documentation)
- [WebSocket Events](#websocket-events)
- [Testing](#testing)
- [Deployment](#deployment)
- [Team](#team)
- [License](#license)

---

## 🎯 About

**QuizBlitz** is an open-source alternative to Kahoot, built as a full-stack vibe-coding examination project. It enables educators to create engaging quiz experiences where:

- 🎓 **Teachers** project questions on a big screen
- 📱 **Students** answer from their phones using colored buttons
- ⚡ **Speed matters**: Faster correct answers score more points
- 🔥 **Streaks**: Consecutive correct answers earn bonus points
- 🏆 **Live leaderboard**: Top 5 players shown after each question
- 🎪 **Podium finale**: Animated reveal of top 3 with confetti
- 📊 **Detailed reports**: Per-question analytics and CSV export

### The Challenge

This project tackles hard real-time problems:
- **Fan-out at scale**: Broadcast to 300+ players simultaneously
- **Server-authoritative timing**: Fair scoring that prevents cheating
- **Latency compensation**: Adjust for network delays
- **State consistency**: Handle disconnects and reconnections gracefully
- **Performance**: Sub-200ms answer acknowledgments under full load

---

## ✨ Features

### Core Features (P0 - Must Have)

#### 🧩 Quiz Management
- ✅ Create quizzes manually with 4 question types:
  - **MCQ**: Multiple choice (2-4 options, 1 correct)
  - **MULTI**: Multi-select (partial credit)
  - **TRUE_FALSE**: Binary choice
  - **TYPE_ANSWER**: Short text with accepted variants
  - **POLL**: No correct answer, no points
- ✅ Drag-and-drop question reordering
- ✅ Image upload per question (Cloudinary)
- ✅ Time limit: 5-120 seconds per question
- ✅ Points multiplier: 0x (poll), 1x (standard), 2x (double)

#### 🤖 AI-Powered Generation
- ✅ Generate questions from **topic text**
- ✅ Generate questions from **uploaded PDF** (text extraction)
- ✅ AI outputs validated JSON (Zod schema)
- ✅ **Review screen**: Approve, reject, or edit before saving
- ✅ Regenerate individual questions (P2 bonus)

#### 🎮 Live Gameplay
- ✅ **Host launches game**: Unique 6-digit PIN + QR code
- ✅ **Players join anonymously**: No signup, just nickname
- ✅ **Lobby**: Live player list on projector screen
- ✅ **Lock lobby**: Prevent new joins after game starts
- ✅ **Kick players**: Remove disruptive participants
- ✅ **Server-driven phases**: LOBBY → QUESTION → REVEAL → LEADERBOARD → PODIUM
- ✅ **Separate screens**: Projector for host, mobile UI for players
- ✅ **Colored answer buttons**: Red/Blue/Yellow/Green with shapes
- ✅ **Timer ring**: Circular countdown synced across all clients

#### 🏆 Scoring System
- ✅ **Speed-based points**: Formula rewards faster correct answers
- ✅ **Streak bonuses**: 2nd correct = +100, 3rd = +200, ... max +500
- ✅ **Latency compensation**: Adjusts for player RTT (ping)
- ✅ **Answer window enforcement**: Rejects late submissions (time limit + 500ms grace)
- ✅ **Multi-select partial credit**: (correctChosen - wrongChosen) / totalCorrect

#### 📊 Reports & Analytics
- ✅ **Summary**: Total players, questions, avg score, completion rate
- ✅ **Per-question stats**: Accuracy %, avg response time, distribution chart
- ✅ **Hardest questions**: Top 3 with lowest accuracy
- ✅ **Per-player table**: Sortable by score, name, accuracy
- ✅ **CSV export**: Download results for Excel analysis

#### 🔄 Reconnection
- ✅ **Players**: Rejoin with player token, restore score and progress
- ✅ **Host**: Resume control after disconnect (JWT-based)
- ✅ **Game pause**: Auto-pause if host disconnects > 60s

### Advanced Features (P1 - Should Have)

- ✅ **Early reveal**: Auto-show results when all players answered
- ✅ **Quiz library**: Browse and copy public quizzes
- ✅ **Admin panel**: User management, quiz moderation, platform metrics
- ✅ **Load test**: 300 simulated players with Artillery
- ✅ **Performance optimization**: In-memory state, batched writes, throttled broadcasts

### Bonus Features (P2 - Nice to Have)

- ⏳ **Team mode**: Group players, calculate team scores
- ⏳ **Assignment mode**: Self-paced quizzes with deadlines
- ⏳ **Redis adapter**: Horizontal scaling with multiple server instances
- ⏳ **Refresh tokens**: Long-lived sessions without frequent logins

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   CLIENT LAYER (Browser)                     │
├────────────────────────┬────────────────────────────────────┤
│  Host Web (React)      │   Player Web (React - Mobile)      │
│  - Quiz Builder        │   - Join via PIN/QR                │
│  - Game Control        │   - Answer Interface               │
│  - Live Screen         │   - Score Display                  │
└───────┬────────────────┴──────────────┬─────────────────────┘
        │                               │
        │  HTTPS/REST + WebSocket       │
        │                               │
┌───────▼───────────────────────────────▼─────────────────────┐
│          APPLICATION LAYER (Node.js + Express)               │
│                                                              │
│  ┌────────────┐  ┌────────────┐  ┌──────────────┐          │
│  │  REST API  │  │ Socket.io  │  │ Game Engine  │          │
│  │   Routes   │  │   Server   │  │ (State Mgmt) │          │
│  └─────┬──────┘  └─────┬──────┘  └──────┬───────┘          │
│        │               │                │                   │
│  ┌─────▼───────────────▼────────────────▼────────┐          │
│  │            Service Layer                      │          │
│  │  Auth · Quiz · Game · AI · Scoring · Report   │          │
│  └────────────────────┬──────────────────────────┘          │
└───────────────────────┼─────────────────────────────────────┘
                        │
        ┌───────────────┼────────────────┐
        │               │                │
┌───────▼────┐  ┌───────▼──────┐  ┌─────▼─────────┐
│  MongoDB   │  │    Redis     │  │ External APIs │
│  (Primary) │  │  (Optional)  │  │ - Gemini AI   │
│            │  │  - Hot State │  │ - Cloudinary  │
└────────────┘  └──────────────┘  └───────────────┘
```

**Key Design Decisions:**
- **Server-authoritative timing**: Prevents cheating; ensures fairness
- **In-memory game state**: Sub-200ms response for 300 players
- **Quiz snapshot**: Report consistency even if quiz edited later
- **Anonymous tokens**: No signup friction for players
- **Batched DB writes**: Answers written at REVEAL, not per-submit
- **Throttled broadcasts**: Host counter updates max every 500ms

---

## 🛠️ Tech Stack

### Frontend
- **React 18+** with **Vite** (or Next.js)
- **Tailwind CSS** for styling
- **Socket.io-client** for real-time communication
- **Framer Motion** for animations (leaderboard, podium)
- **dnd-kit** for drag-and-drop (quiz builder)
- **Recharts** for analytics charts
- **qrcode.react** for QR code generation
- **canvas-confetti** for podium effects

### Backend
- **Node.js 22.12+** with **Express.js**
- **Socket.io** for WebSocket management
- **MongoDB** with **Mongoose** ODM
- **Redis** (optional for P1, recommended for scaling)
- **Zod** for validation
- **bcrypt** for password hashing
- **JWT** for authentication
- **pdf-parse** for PDF text extraction
- **Multer + Cloudinary** for file uploads

### AI Integration
- **Gemini 1.5 Pro** or **OpenAI GPT-4** (JSON mode)
- **Groq** (fast inference alternative)

### DevOps
- **Git + GitHub** for version control
- **Render/Railway** for backend deployment
- **Vercel/Netlify** for frontend deployment
- **MongoDB Atlas** (free tier)
- **Artillery** for load testing

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 22.12.0
- **npm** or **yarn**
- **MongoDB** (local or Atlas account)
- **Redis** (optional for P1; can use in-memory for development)
- **Git**

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/DeeptiYadav10648/QuizBlitz.git
   cd QuizBlitz
   ```

2. **Install backend dependencies:**
   ```bash
   cd server
   npm install
   ```

3. **Install frontend dependencies:**
   ```bash
   cd ../client
   npm install
   ```

### Environment Variables

#### Backend (`server/.env`)

Create a `.env` file in the `server` directory. Use `.env.example` as a template:

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database
MONGO_URI=mongodb://localhost:27017/quizblitz
# Or MongoDB Atlas:
# MONGO_URI=mongodb+srv://user:password@cluster.mongodb.net/quizblitz

# Redis (optional for P0)
REDIS_URL=redis://localhost:6379
# Or Upstash:
# REDIS_URL=redis://default:password@redis-host:6379

# Authentication
JWT_SECRET=your-secret-key-min-32-characters-change-this
JWT_EXPIRES_IN=7d

# AI Provider (choose one)
AI_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
# OPENAI_API_KEY=your-openai-api-key
# GROQ_API_KEY=your-groq-api-key

# File Upload
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name

# Game Config
ANSWER_GRACE_MS=500
MAX_PLAYERS_PER_GAME=300
```

#### Frontend (`client/.env`)

Create a `.env` file in the `client` directory:

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

### Running Locally

#### Option 1: Run Both Servers Separately

**Terminal 1 - Backend:**
```bash
cd server
npm run seed    # Seed database with demo data (optional)
npm run dev     # Start backend on http://localhost:5000
```

**Terminal 2 - Frontend:**
```bash
cd client
npm run dev     # Start frontend on http://localhost:5173
```

#### Option 2: Run Concurrently (Root Package Script)

```bash
npm install         # Install concurrently in root
npm run dev         # Starts both backend and frontend
```

#### Access the Application

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000/api/v1
- **Health Check**: http://localhost:5000/health

#### Demo Credentials (After Seeding)

```
Host Account:
Email: teacher@demo.com
Password: Teacher@123

Admin Account:
Email: admin@demo.com
Password: Admin@123
```

---

## 📁 Project Structure

```
QuizBlitz/
├── client/                    # Frontend (React + Vite)
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Landing.jsx           # Home + PIN entry
│   │   │   ├── Join.jsx              # Nickname entry
│   │   │   ├── Play.jsx              # Player game screen
│   │   │   ├── host/
│   │   │   │   ├── Dashboard.jsx
│   │   │   │   ├── Quizzes.jsx       # Quiz library
│   │   │   │   ├── QuizBuilder.jsx   # Create/edit
│   │   │   │   ├── HostGame.jsx      # Projector screen
│   │   │   │   └── Report.jsx        # Analytics
│   │   │   ├── Library.jsx           # Public quizzes
│   │   │   └── Admin.jsx             # Admin panel
│   │   ├── components/
│   │   │   ├── game/
│   │   │   │   ├── AnswerButton.jsx
│   │   │   │   ├── TimerRing.jsx
│   │   │   │   ├── Leaderboard.jsx
│   │   │   │   ├── Podium.jsx
│   │   │   │   └── QuestionDisplay.jsx
│   │   │   ├── builder/
│   │   │   │   ├── QuestionEditor.jsx
│   │   │   │   ├── AIGenerateDrawer.jsx
│   │   │   │   └── QuestionList.jsx
│   │   │   └── common/
│   │   ├── hooks/
│   │   │   ├── useSocket.js
│   │   │   ├── useGame.js
│   │   │   ├── useAuth.js
│   │   │   └── useLatency.js
│   │   ├── contexts/
│   │   ├── services/
│   │   └── utils/
│   ├── package.json
│   └── vite.config.js
│
├── server/                    # Backend (Node.js + Express)
│   ├── src/
│   │   ├── server.js                 # Entry point
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── redis.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Quiz.js
│   │   │   ├── Game.js
│   │   │   ├── Player.js
│   │   │   └── AIJob.js
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   │   ├── authService.js
│   │   │   ├── quizService.js
│   │   │   ├── gameService.js
│   │   │   ├── scoringService.js
│   │   │   ├── aiService.js
│   │   │   └── reportService.js
│   │   ├── realtime/
│   │   │   ├── game.engine.js        # State machine
│   │   │   ├── host.handlers.js
│   │   │   └── player.handlers.js
│   │   ├── middlewares/
│   │   ├── validators/
│   │   └── utils/
│   ├── scripts/
│   │   └── seed.js
│   ├── tests/
│   ├── package.json
│   └── .env.example
│
├── loadtest/                  # Load testing scripts
│   └── join-and-answer.js
│
├── .kiro/                     # Spec documents
│   └── specs/
│       └── kahoot-battle-live-quiz-arena/
│           ├── design.md              # Architecture doc
│           ├── requirements.md        # This file
│           └── .config.kiro
│
├── PROMPTS.md                 # AI prompts used in development
├── README.md                  # This file
├── package.json               # Root package (scripts)
└── .gitignore
```

---

## 📡 API Documentation

### Base URL: `/api/v1`

### Authentication Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/auth/register` | Public | Register new host account |
| POST | `/auth/login` | Public | Login and receive JWT |
| POST | `/auth/logout` | Host | Logout (optional token invalidation) |
| GET | `/auth/me` | Host | Get current user profile |

### Quiz Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/quizzes` | Host | List my quizzes |
| POST | `/quizzes` | Host | Create new quiz |
| GET | `/quizzes/:id` | Owner | Get quiz by ID |
| PATCH | `/quizzes/:id` | Owner | Update quiz |
| DELETE | `/quizzes/:id` | Owner | Delete quiz |
| POST | `/quizzes/:id/duplicate` | Host | Copy quiz to my library |

### Game Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/games` | Host | Launch game → { gameId, pin } |
| POST | `/games/:pin/join` | Public | Join game → { playerToken } |
| GET | `/games/:id/report` | Owner | Get report JSON |
| GET | `/games/:id/report.csv` | Owner | Download CSV |

### AI Generation Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/ai/generate` | Host | Generate questions from topic or PDF |

**Body (multipart/form-data):**
```json
{
  "topic": "Operating Systems - Deadlocks",
  "pdf": "<file>",
  "count": 10,
  "types": ["MCQ", "TRUE_FALSE"],
  "difficulty": "medium"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "draftQuestions": [
      {
        "type": "MCQ",
        "text": "What is a deadlock?",
        "options": [
          { "id": "a", "text": "...", "isCorrect": true },
          { "id": "b", "text": "...", "isCorrect": false }
        ],
        "timeLimitSec": 20,
        "pointsMultiplier": 1
      }
    ]
  }
}
```

### Library Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/library?search=...&subject=...` | Host | Browse public quizzes |

### Admin Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/admin/users` | Admin | List all users |
| PATCH | `/admin/users/:id` | Admin | Update user (deactivate, role change) |
| GET | `/admin/metrics` | Admin | Platform metrics (live games, players) |
| GET | `/admin/moderation` | Admin | Flagged quizzes queue |

---

## 🔌 WebSocket Events

### Player → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `player:connect` | `{ pin, playerToken }` | Join/rejoin game |
| `answer:submit` | `{ questionIndex, optionIds, text, clientElapsedMs }` | Submit answer |
| `ping` | `timestamp` | Latency measurement |

### Server → Player

| Event | Payload | Description |
|-------|---------|-------------|
| `game:state` | `{ phase, currentIndex, score, streak }` | Current state (on connect) |
| `question:show` | `{ index, total, type, text, options, timeLimitSec, releasedAt }` | New question |
| `answer:ack` | `{ accepted: boolean, code? }` | Answer acknowledgment |
| `answer:result` | `{ correct, points, streak, rank }` | Personal result |
| `question:reveal` | `{ correctIds, distribution }` | Show correct answer |
| `leaderboard` | `topPlayers[]` | Top 5 rankings |
| `game:podium` | `topPlayers[]` | Top 3 finale |
| `final:rank` | `{ rank, total }` | Player's final rank |
| `kicked` | — | Player removed |
| `pong` | `timestamp` | Latency response |

### Host → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `host:authenticate` | `{ gameId, token }` | Authenticate host socket |
| `host:start` | — | Start game (LOBBY → QUESTION) |
| `host:next` | — | Next question |
| `host:skip` | — | Skip to reveal |
| `host:kick` | `{ playerId }` | Kick player |
| `host:lock-lobby` | — | Prevent new joins |
| `host:end` | — | End game |

### Server → Host

| Event | Payload | Description |
|-------|---------|-------------|
| `game:state` | `{ phase, currentIndex, playerCount }` | Current state |
| `lobby:players` | `players[]` | Live player list (batched) |
| `answer:count` | `{ answered, total }` | Live counter (throttled) |
| `game:paused` | — | Host disconnected |
| `game:resumed` | — | Host reconnected |

---

## 🧪 Testing

### Unit Tests

```bash
cd server
npm test                # Run all tests
npm test -- --coverage  # With coverage report
```

**Example Test (Scoring Service):**
```javascript
describe('ScoringService', () => {
  test('calculates points with speed decay', () => {
    const result = scoringService.calculatePoints({
      correct: true,
      responseMs: 4200,
      timeLimitMs: 20000,
      pointsMultiplier: 1,
      streak: 0
    });

    expect(result.points).toBe(895);
    expect(result.newStreak).toBe(1);
  });
});
```

### Load Testing

**Run 300-player simulation:**
```bash
cd loadtest
node join-and-answer.js
```

**Expected Output:**
```
✓ 300 players joined in 8.2s
✓ Answer ack p95: 187ms
✓ Zero errors
✓ All answers recorded
```

**Artillery Alternative:**
```bash
npm install -g artillery
artillery run loadtest/artillery-config.yml
```

---

## 🚢 Deployment

### Backend (Render / Railway)

1. **Connect GitHub Repo**
2. **Set Environment Variables** (all from `.env.example`)
3. **Configure:**
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Enable WebSocket support

4. **Deploy**: Auto-deploy on push to `main`

### Frontend (Vercel / Netlify)

1. **Connect GitHub Repo**
2. **Set Environment Variables:**
   ```
   VITE_API_URL=https://quizblitz-api.onrender.com
   VITE_SOCKET_URL=https://quizblitz-api.onrender.com
   ```
3. **Configure:**
   - Build Command: `npm run build`
   - Output Directory: `dist`

4. **Deploy**: Auto-deploy on push to `main`

### Database (MongoDB Atlas)

1. Create free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Whitelist all IPs: `0.0.0.0/0` (or restrict to deployment IPs)
3. Copy connection string to `MONGO_URI`

### Redis (Optional - Upstash)

1. Create free database at [upstash.com](https://upstash.com/)
2. Copy Redis URL to `REDIS_URL`

---

## 👥 Team

| Name | Roll No. | GitHub | Primary Responsibility |
|------|----------|--------|------------------------|
| [Your Name] | [Roll] | [@username](https://github.com/username) | Realtime lead (Game Engine, Sockets) |
| [Member 2] | [Roll] | [@username](https://github.com/username) | Backend (APIs, Scoring, Reports) |
| [Member 3] | [Roll] | [@username](https://github.com/username) | AI Integration (PDF extraction, prompts) |
| [Member 4] | [Roll] | [@username](https://github.com/username) | Frontend lead (UI/UX, Animations) |

---

## 📄 License

This project is licensed under the **MIT License**. See [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Inspiration**: Kahoot!, Quizizz, Mentimeter
- **Exam**: W3Grads Full Stack Development · End-Term Vibe Coding Examination
- **Tools**: Claude, Cursor, Windsurf (AI-assisted development)

---

## 📞 Support

For issues or questions:
- **GitHub Issues**: [Create an issue](https://github.com/DeeptiYadav10648/QuizBlitz/issues)
- **Exam**: Ask your instructor or TA

---

## 🎓 Development Notes

### Key Learnings
- Real-time systems require server-authoritative design for fairness
- In-memory state + batched writes = performance at scale
- Latency compensation prevents network-based unfairness
- Reconnection requires stateless tokens and idempotency
- Load testing early prevents late surprises

### Common Pitfalls Avoided
- ❌ Sending `isCorrect` to players before REVEAL
- ❌ Using client timestamp for scoring (vulnerable to cheating)
- ❌ Writing every answer to MongoDB immediately (database overload)
- ❌ Broadcasting 300 personal results to everyone (network waste)
- ❌ No reconnection logic (refresh loses all progress)

---

**Built with ❤️ for the W3Grads Full Stack Examination**

**🚀 Ready to QuizBlitz? Let's go!**
