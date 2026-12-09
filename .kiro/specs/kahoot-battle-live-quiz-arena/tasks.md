# Tasks — Kahoot Battle (QuizBlitz)

**Team Size:** 5 (A, B, C, D, E)  
**Timeline:** 2 hours for MVP (Task 0), then parallel development  
**Priority:** P0 = Must Have, P1 = Should Have, P2 = Bonus

---

## 🚨 TASK 0: MVP Foundation (2 Hours) — Assign to ONE Teammate

**Assignee:** A (or any one team member)  
**Deadline:** 2 hours from start  
**Goal:** Working scaffold that all team members can build on simultaneously

### What This MVP Includes:
✅ Basic project structure (client + server folders)  
✅ MongoDB connection working  
✅ One working REST API endpoint  
✅ One working page (frontend loads and talks to backend)  
✅ Socket.io connection established  
✅ Environment setup documented  
✅ All team members can clone and run locally  

### Detailed Steps:

#### Step 1: Repository Setup (15 min)
- [ ] 0.1.1 Create root `package.json` with scripts
  ```json
  {
    "scripts": {
      "dev": "concurrently \"npm run server\" \"npm run client\"",
      "server": "cd server && npm run dev",
      "client": "cd client && npm run dev"
    }
  }
  ```
- [ ] 0.1.2 Create `.gitignore` (node_modules, .env, dist)
- [ ] 0.1.3 Create `server/` and `client/` directories

#### Step 2: Backend Scaffold (45 min)
- [ ] 0.2.1 Initialize server: `cd server && npm init -y`
- [ ] 0.2.2 Install dependencies:
  ```bash
  npm install express mongoose cors dotenv socket.io
  npm install -D nodemon
  ```
- [ ] 0.2.3 Create `server/src/server.js`:
  ```javascript
  const express = require('express');
  const mongoose = require('mongoose');
  const cors = require('cors');
  const http = require('http');
  const { Server } = require('socket.io');
  require('dotenv').config();

  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173' }
  });

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date() });
  });

  // Test API
  app.get('/api/v1/test', (req, res) => {
    res.json({ message: 'API is working!' });
  });

  // Socket.io connection
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    socket.emit('welcome', { message: 'Connected to QuizBlitz server' });
    
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });

  // MongoDB connection
  mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('MongoDB connected'))
    .catch(err => console.error('MongoDB error:', err));

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
  ```
- [ ] 0.2.4 Create `server/.env.example`:
  ```env
  PORT=5000
  MONGO_URI=mongodb://localhost:27017/quizblitz
  CLIENT_URL=http://localhost:5173
  NODE_ENV=development
  ```
- [ ] 0.2.5 Create `server/.env` (copy from .env.example, fill real values)
- [ ] 0.2.6 Add to `server/package.json`:
  ```json
  "scripts": {
    "dev": "nodemon src/server.js",
    "start": "node src/server.js"
  }
  ```
- [ ] 0.2.7 Test: `npm run dev` → should connect to MongoDB

#### Step 3: Frontend Scaffold (45 min)
- [ ] 0.3.1 Initialize client: `npm create vite@latest client -- --template react`
- [ ] 0.3.2 Install dependencies:
  ```bash
  cd client
  npm install
  npm install socket.io-client axios
  npm install -D tailwindcss postcss autoprefixer
  npx tailwindcss init -p
  ```
- [ ] 0.3.3 Configure Tailwind (`client/tailwind.config.js`):
  ```javascript
  export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: { extend: {} },
    plugins: []
  }
  ```
- [ ] 0.3.4 Add to `client/src/index.css`:
  ```css
  @tailwind base;
  @tailwind components;
  @tailwind utilities;
  ```
- [ ] 0.3.5 Create `client/.env`:
  ```env
  VITE_API_URL=http://localhost:5000
  VITE_SOCKET_URL=http://localhost:5000
  ```
- [ ] 0.3.6 Create `client/src/App.jsx`:
  ```jsx
  import { useEffect, useState } from 'react';
  import { io } from 'socket.io-client';
  import axios from 'axios';

  function App() {
    const [apiStatus, setApiStatus] = useState('Checking...');
    const [socketStatus, setSocketStatus] = useState('Connecting...');

    useEffect(() => {
      // Test API
      axios.get(`${import.meta.env.VITE_API_URL}/api/v1/test`)
        .then(res => setApiStatus(res.data.message))
        .catch(() => setApiStatus('API Error'));

      // Test Socket
      const socket = io(import.meta.env.VITE_SOCKET_URL);
      socket.on('welcome', (data) => {
        setSocketStatus(data.message);
      });

      return () => socket.disconnect();
    }, []);

    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-2xl max-w-md w-full">
          <h1 className="text-4xl font-bold text-center text-purple-600 mb-6">
            QuizBlitz MVP
          </h1>
          <div className="space-y-4">
            <div className="p-4 bg-gray-100 rounded">
              <p className="font-semibold">API Status:</p>
              <p className="text-green-600">{apiStatus}</p>
            </div>
            <div className="p-4 bg-gray-100 rounded">
              <p className="font-semibold">Socket Status:</p>
              <p className="text-green-600">{socketStatus}</p>
            </div>
          </div>
          <p className="text-center text-gray-600 mt-6">
            ✅ MVP Foundation Ready!
          </p>
        </div>
      </div>
    );
  }

  export default App;
  ```
- [ ] 0.3.7 Test: `npm run dev` → should see "API is working!" and "Connected to QuizBlitz server"

#### Step 4: Documentation (15 min)
- [ ] 0.4.1 Update root `README.md` with setup instructions
- [ ] 0.4.2 Create `SETUP.md` with:
  ```markdown
  # Quick Setup for Team

  ## Prerequisites
  - Node.js 18+
  - MongoDB running locally OR Atlas URI

  ## Steps
  1. Clone repo: `git clone <url> && cd QuizBlitz`
  2. Install root deps: `npm install`
  3. Backend setup:
     - `cd server && npm install`
     - Copy `server/.env.example` to `server/.env`
     - Fill MONGO_URI (local or Atlas)
  4. Frontend setup:
     - `cd ../client && npm install`
  5. Run both: `npm run dev` (from root)
  6. Open http://localhost:5173

  ## Verify
  - See green checkmarks on the page
  - Backend logs show MongoDB connected
  ```
- [ ] 0.4.3 Commit and push:
  ```bash
  git add -A
  git commit -m "feat: MVP foundation - working scaffold"
  git push origin main
  ```
- [ ] 0.4.4 Notify team: "MVP ready! Pull and run `npm install && npm run dev`"

### MVP Success Criteria:
✅ All 5 team members can clone, install, and run locally  
✅ Frontend loads and shows API + Socket connected  
✅ MongoDB connection established  
✅ No errors in console  
✅ Ready for parallel development  

---

## 👥 Team Task Distribution

### Team Member A: Authentication & User Management
**Focus:** Auth system, JWT, user roles, admin panel

#### Phase 1: Auth Foundation (Priority: P0)
- [ ] 1.1 Create User model (`server/src/models/User.js`)
  - Fields: name, email, passwordHash, role (HOST/ADMIN), isActive
  - Indexes: email (unique)
  - Methods: comparePassword()
- [ ] 1.2 Install auth dependencies:
  ```bash
  npm install bcrypt jsonwebtoken zod
  ```
- [ ] 1.3 Create auth service (`server/src/services/authService.js`)
  - `register(name, email, password)` → hash password, create user, return JWT
  - `login(email, password)` → verify, return JWT
  - `verifyToken(token)` → decode and validate
- [ ] 1.4 Create auth routes (`server/src/routes/auth.routes.js`)
  - POST `/api/v1/auth/register`
  - POST `/api/v1/auth/login`
  - GET `/api/v1/auth/me` (protected)
- [ ] 1.5 Create auth middleware (`server/src/middlewares/auth.middleware.js`)
  - Extract JWT from Authorization header
  - Verify and attach `req.user`
  - Return 401 if invalid
- [ ] 1.6 Create validation schemas (`server/src/validators/auth.validator.js`)
  - Zod schemas for register/login
  - Password rules: min 8 chars, uppercase, lowercase, number, special char
- [ ] 1.7 Add rate limiting (`server/src/middlewares/rateLimit.middleware.js`)
  ```bash
  npm install express-rate-limit
  ```
  - Login: 5 attempts per 15 min
  - Register: 3 attempts per hour

#### Phase 2: Frontend Auth UI (Priority: P0)
- [ ] 1.8 Create auth service (`client/src/services/authService.js`)
  - `register()`, `login()`, `logout()`, `getCurrentUser()`
- [ ] 1.9 Create AuthContext (`client/src/contexts/AuthContext.jsx`)
  - Store user, token in state
  - Persist token in localStorage
  - Provide login/logout functions
- [ ] 1.10 Create Login page (`client/src/pages/Login.jsx`)
  - Email + password form
  - Validation with error messages
  - Redirect to dashboard on success
- [ ] 1.11 Create Register page (`client/src/pages/Register.jsx`)
  - Name, email, password, confirm password
  - Client-side validation
- [ ] 1.12 Create ProtectedRoute component
  - Check if user logged in
  - Redirect to login if not

#### Phase 3: Admin Panel (Priority: P1)
- [ ] 1.13 Create admin routes (`server/src/routes/admin.routes.js`)
  - GET `/api/v1/admin/users` → list all users
  - PATCH `/api/v1/admin/users/:id` → deactivate, change role
  - GET `/api/v1/admin/metrics` → live games, players count
- [ ] 1.14 Create Admin page (`client/src/pages/Admin.jsx`)
  - User management table
  - Deactivate button
  - Role change dropdown
- [ ] 1.15 Add role-based middleware
  - Check `req.user.role === 'ADMIN'`
  - Return 403 if not admin

#### Testing & Polish
- [ ] 1.16 Test registration with weak password → should reject
- [ ] 1.17 Test login with wrong password → should return error
- [ ] 1.18 Test protected route without token → should return 401
- [ ] 1.19 Test admin accessing user list → should work
- [ ] 1.20 Test host accessing admin route → should return 403

**Estimated Time:** 6-8 hours

---

### Team Member B: Quiz Management & AI Integration
**Focus:** Quiz CRUD, AI generation from topic/PDF, validation

#### Phase 1: Quiz Model & CRUD (Priority: P0)
- [ ] 2.1 Create Quiz model (`server/src/models/Quiz.js`)
  - Fields: ownerId, title, description, coverUrl, visibility, subject, questions[], timesPlayed
  - Question schema: type, text, imageUrl, options[], acceptedAnswers[], timeLimitSec, pointsMultiplier, order
  - Indexes: ownerId + createdAt, visibility + subject
- [ ] 2.2 Create quiz service (`server/src/services/quizService.js`)
  - `create(ownerId, quizData)`
  - `update(quizId, ownerId, updates)`
  - `delete(quizId, ownerId)`
  - `getById(quizId)` → check ownership
  - `listByOwner(ownerId)`
- [ ] 2.3 Create quiz routes (`server/src/routes/quiz.routes.js`)
  - GET `/api/v1/quizzes` → list my quizzes
  - POST `/api/v1/quizzes` → create
  - GET `/api/v1/quizzes/:id` → get one
  - PATCH `/api/v1/quizzes/:id` → update
  - DELETE `/api/v1/quizzes/:id` → delete
  - POST `/api/v1/quizzes/:id/duplicate` → copy to my library
- [ ] 2.4 Create quiz validator (`server/src/validators/quiz.validator.js`)
  - Zod schemas for each question type
  - MCQ: ≥2 options, exactly 1 correct
  - TYPE_ANSWER: ≥1 acceptedAnswers
  - Time limit: 5-120s

#### Phase 2: AI Generation (Priority: P0)
- [ ] 2.5 Install AI dependencies:
  ```bash
  npm install @google/generative-ai pdf-parse multer
  ```
- [ ] 2.6 Set up Cloudinary for file uploads:
  ```bash
  npm install cloudinary multer-storage-cloudinary
  ```
- [ ] 2.7 Create AI service (`server/src/services/aiService.js`)
  - `generateFromTopic(topic, count, types, difficulty)`
  - `generateFromPDF(pdfBuffer, count, types, difficulty)`
  - `extractPDFText(buffer)` → use pdf-parse
  - `callLLM(prompt)` → Gemini API in JSON mode
  - `validateQuestions(questions)` → Zod validation
- [ ] 2.8 Create AI routes (`server/src/routes/ai.routes.js`)
  - POST `/api/v1/ai/generate` (multipart/form-data)
  - Body: topic?, pdf?, count, types[], difficulty
  - Response: { draftQuestions: [...] }
- [ ] 2.9 Create AIJob model (optional for tracking)
  - Fields: hostId, source (TOPIC/PDF), status, draftQuestions, error

#### Phase 3: Frontend Quiz Builder (Priority: P0)
- [ ] 2.10 Create Quizzes page (`client/src/pages/host/Quizzes.jsx`)
  - Grid of quiz cards (cover, title, question count)
  - Actions: Edit, Host, Duplicate, Delete
- [ ] 2.11 Create QuizBuilder page (`client/src/pages/host/QuizBuilder.jsx`)
  - Left panel: Question list (draggable)
  - Center: Question editor
  - Right panel: Settings (time, points, type)
  - Autosave every 5s (debounced)
- [ ] 2.12 Install drag-and-drop:
  ```bash
  npm install @dnd-kit/core @dnd-kit/sortable
  ```
- [ ] 2.13 Create QuestionEditor component
  - MCQ: add/remove options, mark correct
  - TYPE_ANSWER: add accepted variants
  - Image upload button
- [ ] 2.14 Create AIGenerateDrawer component
  - Tab 1: Topic text input
  - Tab 2: PDF upload
  - Settings: count, types checkboxes, difficulty radio
  - "Generate" button → shows loading spinner
  - Review screen: approve/reject each question

#### Testing & Polish
- [ ] 2.15 Test creating quiz with all question types
- [ ] 2.16 Test AI generation from topic → should return valid JSON
- [ ] 2.17 Test AI generation from PDF → extract text correctly
- [ ] 2.18 Test validation: MCQ with 0 correct options → should reject
- [ ] 2.19 Test drag-and-drop reordering → order updated

**Estimated Time:** 8-10 hours

---

### Team Member C: Game Engine & Real-Time System
**Focus:** Game state machine, Socket.io, server timers, reconnection

#### Phase 1: Game Models (Priority: P0)
- [ ] 3.1 Create Game model (`server/src/models/Game.js`)
  - Fields: quizId, hostId, pin (unique), status, phase, currentIndex, quizSnapshot, lobbyLocked, startedAt, endedAt
  - Indexes: pin, hostId + createdAt, status
- [ ] 3.2 Create Player model (`server/src/models/Player.js`)
  - Fields: gameId, nickname, tokenHash, score, streak, answers[], connected, kicked
  - Indexes: gameId + nickname, gameId + score (desc), tokenHash
- [ ] 3.3 Create game service (`server/src/services/gameService.js`)
  - `launchGame(quizId, hostId)` → generate PIN, snapshot quiz, create game
  - `joinGame(pin, nickname)` → validate, create player, return token
  - `endGame(gameId)` → set status=ENDED, free PIN

#### Phase 2: Game Engine (Priority: P0)
- [ ] 3.4 Create game engine (`server/src/realtime/game.engine.js`)
  ```javascript
  class LiveGame {
    constructor(gameId, quizSnapshot, emitter) {
      this.gameId = gameId;
      this.quiz = quizSnapshot;
      this.emitter = emitter;
      this.phase = 'LOBBY';
      this.currentIndex = -1;
      this.questionTimer = null;
      this.phaseTimer = null;
      this.connectedPlayers = new Set();
      this.answeredPlayers = new Set();
    }

    async startGame() { /* LOBBY → QUESTION */ }
    async showQuestion() { /* broadcast question, start timer */ }
    async reveal() { /* QUESTION → REVEAL */ }
    async showLeaderboard() { /* REVEAL → LEADERBOARD */ }
    async nextQuestion() { /* increment index */ }
    async showPodium() { /* LEADERBOARD → PODIUM */ }
    async endGame() { /* cleanup */ }
    checkEarlyReveal() { /* if all answered, trigger reveal */ }
    pause() { /* host disconnect */ }
    resume() { /* host reconnect */ }
  }
  ```
- [ ] 3.5 Create PIN generator (`server/src/utils/pin.generator.js`)
  - Generate random 6-digit PIN (not sequential)
  - Check uniqueness against active games

#### Phase 3: Socket.io Handlers (Priority: P0)
- [ ] 3.6 Create player handlers (`server/src/realtime/player.handlers.js`)
  - `player:connect` → join room, send game state
  - `answer:submit` → validate, score, ack
  - `ping` → measure RTT
  - `disconnect` → mark player as disconnected
- [ ] 3.7 Create host handlers (`server/src/realtime/host.handlers.js`)
  - `host:authenticate` → verify JWT, join host room
  - `host:start` → trigger gameEngine.startGame()
  - `host:next` → gameEngine.nextQuestion()
  - `host:skip` → gameEngine.reveal()
  - `host:kick` → remove player
  - `host:lock-lobby` → prevent joins
  - `host:end` → gameEngine.endGame()
- [ ] 3.8 Set up Socket.io server (`server/src/server.js`)
  - Initialize io with CORS
  - Import and register handlers
  - Create game engine instances map

#### Phase 4: Frontend Socket Integration (Priority: P0)
- [ ] 3.9 Create socket hook (`client/src/hooks/useSocket.js`)
  - Connect to server
  - Emit and listen to events
  - Auto-reconnect
- [ ] 3.10 Create HostGame page (`client/src/pages/host/HostGame.jsx`)
  - Show PIN + QR code in lobby
  - Control buttons: Start, Next, Skip, End
  - Display question with timer ring
  - Show answer count: "X / Y answered"
- [ ] 3.11 Create Play page (`client/src/pages/Play.jsx`)
  - Phase-aware rendering
  - Colored answer buttons (Red/Blue/Yellow/Green)
  - Show "Waiting..." between phases
  - Display personal result after each question

#### Phase 5: Reconnection (Priority: P0)
- [ ] 3.12 Player reconnection logic
  - On connect, check localStorage for playerToken
  - Send token to server
  - Restore score, streak, game phase
- [ ] 3.13 Host reconnection logic
  - On connect, verify JWT
  - Restore game control panel
  - Resume game if paused

#### Testing & Polish
- [ ] 3.14 Test full game flow with 3 phones
  - Launch game → join → answer → see results
- [ ] 3.15 Test player refresh mid-question → should rejoin
- [ ] 3.16 Test host disconnect → game should pause
- [ ] 3.17 Test all 3 players answer → early reveal triggers

**Estimated Time:** 10-12 hours

---

### Team Member D: Scoring System & Reports
**Focus:** Server-side scoring, latency compensation, analytics, CSV export

#### Phase 1: Scoring Service (Priority: P0)
- [ ] 4.1 Create scoring service (`server/src/services/scoringService.js`)
  ```javascript
  class ScoringService {
    calculatePoints({ correct, responseMs, timeLimitMs, pointsMultiplier, streak }) {
      // Speed-based formula
      const basePoints = 1000 * pointsMultiplier;
      const speedFactor = 1 - (responseMs / timeLimitMs) / 2;
      const points = Math.round(basePoints * Math.max(0, speedFactor));

      // Streak bonus
      const newStreak = correct ? streak + 1 : 0;
      const streakBonus = newStreak >= 2 
        ? Math.min(100 * (newStreak - 1), 500) 
        : 0;

      return {
        points: points + streakBonus,
        streakBonus,
        newStreak
      };
    }

    compensateLatency(clientElapsedMs, playerRtt, releasedAt) {
      const serverReceivedAt = Date.now();
      const rawResponseMs = serverReceivedAt - releasedAt;
      const compensatedMs = rawResponseMs - (playerRtt / 2);
      return Math.max(0, compensatedMs);
    }

    isAnswerValid(releasedAt, timeLimitMs, graceMs = 500) {
      return Date.now() <= releasedAt + timeLimitMs + graceMs;
    }

    calculateMultiPoints({ correctChosen, wrongChosen, totalCorrect, basePoints }) {
      const ratio = (correctChosen - wrongChosen) / totalCorrect;
      return Math.max(0, Math.round(basePoints * ratio));
    }

    normalizeTypeAnswer(text) {
      return text.trim().toLowerCase().replace(/\s+/g, ' ');
    }

    checkTypeAnswer(userAnswer, acceptedAnswers) {
      const normalized = this.normalizeTypeAnswer(userAnswer);
      return acceptedAnswers.some(accepted => 
        this.normalizeTypeAnswer(accepted) === normalized
      );
    }
  }
  ```
- [ ] 4.2 Integrate scoring into answer handler
  - Calculate responseMs with latency compensation
  - Check answer correctness
  - Calculate points
  - Update player score and streak
  - Store answer in memory (Redis or Map)

#### Phase 2: Answer Storage & Deduplication (Priority: P0)
- [ ] 4.3 Set up Redis (optional) or in-memory Map
  ```bash
  npm install redis
  ```
- [ ] 4.4 Create deduplication logic
  - Key: `answer:${gameId}:${playerId}:${qIndex}`
  - Check before accepting answer
  - Set with 5min expiry
- [ ] 4.5 Batch write answers to MongoDB
  - On REVEAL phase, flush all answers
  - Use bulkWrite for performance

#### Phase 3: Report Generation (Priority: P0)
- [ ] 4.6 Create report service (`server/src/services/reportService.js`)
  ```javascript
  async function generateReport(gameId) {
    const game = await Game.findById(gameId).populate('hostId quizId');
    const players = await Player.find({ gameId }).sort({ score: -1 });

    // Summary
    const summary = {
      totalPlayers: players.length,
      totalQuestions: game.quizSnapshot.length,
      averageScore: players.reduce((sum, p) => sum + p.score, 0) / players.length,
      completionRate: calculateCompletionRate(players, game.quizSnapshot.length)
    };

    // Per-question stats
    const questionStats = game.quizSnapshot.map((q, index) => {
      const answers = players.map(p => p.answers.find(a => a.qIndex === index));
      const correctCount = answers.filter(a => a?.correct).length;
      const totalCount = answers.filter(a => a).length;
      const accuracy = totalCount > 0 ? (correctCount / totalCount) * 100 : 0;

      return {
        index,
        text: q.text,
        correctCount,
        incorrectCount: totalCount - correctCount,
        accuracy,
        avgResponseTime: calculateAvgResponseTime(answers),
        distribution: calculateDistribution(answers, q)
      };
    });

    // Hardest questions (top 3 lowest accuracy)
    const hardestQuestions = questionStats
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 3);

    // Player results
    const playerResults = players.map((p, index) => ({
      nickname: p.nickname,
      score: p.score,
      rank: index + 1,
      correctCount: p.answers.filter(a => a.correct).length,
      avgResponseTime: calculatePlayerAvgResponseTime(p.answers),
      streak: p.streak
    }));

    return {
      gameId,
      quizTitle: game.quizSnapshot.title || game.quizId.title,
      hostName: game.hostId.name,
      playedAt: game.startedAt,
      duration: (game.endedAt - game.startedAt) / 1000,
      summary,
      questionStats,
      hardestQuestions,
      playerResults
    };
  }
  ```
- [ ] 4.7 Create report routes
  - GET `/api/v1/games/:id/report` → JSON
  - GET `/api/v1/games/:id/report.csv` → CSV download

#### Phase 4: Frontend Report Page (Priority: P0)
- [ ] 4.8 Install charting library:
  ```bash
  npm install recharts
  ```
- [ ] 4.9 Create Report page (`client/src/pages/host/Report.jsx`)
  - Summary cards (4 metrics)
  - Bar chart: Accuracy per question (Recharts)
  - Hardest questions section
  - Player results table (sortable)
  - "Download CSV" button
- [ ] 4.10 Create CSV export function
  ```javascript
  function exportCSV(playerResults) {
    const headers = ['Rank', 'Nickname', 'Score', 'Correct', 'Incorrect', 'Avg Response Time', 'Streak'];
    const rows = playerResults.map(p => [
      p.rank,
      p.nickname,
      p.score,
      p.correctCount,
      p.incorrectCount,
      `${p.avgResponseTime.toFixed(1)}s`,
      p.streak
    ]);

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-report-${Date.now()}.csv`;
    a.click();
  }
  ```

#### Testing & Polish
- [ ] 4.11 Test scoring: 4.2s response on 20s question → should give 895 points
- [ ] 4.12 Test streak: 2nd correct answer → should add +100 bonus
- [ ] 4.13 Test latency compensation with high RTT → score should be fair
- [ ] 4.14 Test report generation → all stats accurate
- [ ] 4.15 Test CSV export → opens in Excel correctly

**Estimated Time:** 6-8 hours

---

### Team Member E: UI/UX & Animations
**Focus:** Player experience, host projector screen, animations, responsiveness

#### Phase 1: Design System (Priority: P0)
- [ ] 5.1 Create color palette (`client/src/utils/colors.js`)
  ```javascript
  export const ANSWER_COLORS = {
    RED: '#E21B3C',      // Answer A
    BLUE: '#1368CE',     // Answer B
    YELLOW: '#D89E00',   // Answer C
    GREEN: '#26890C'     // Answer D
  };
  export const BRAND = '#46178F';  // Purple
  export const SURFACE = '#FFFFFF';
  ```
- [ ] 5.2 Create reusable components:
  - `Button.jsx` → primary, secondary, danger variants
  - `Input.jsx` → with validation states
  - `Card.jsx` → quiz cards, player cards
  - `Modal.jsx` → confirmations, dialogs
  - `Toast.jsx` → success/error notifications

#### Phase 2: Player UI (Priority: P0)
- [ ] 5.3 Create Landing page (`client/src/pages/Landing.jsx`)
  - Hero section with "Enter Game PIN"
  - Large input (mobile-friendly)
  - "Join" button
  - "Host Login" link
- [ ] 5.4 Create Join page (`client/src/pages/Join.jsx`)
  - Nickname input with validation
  - Character count (2-15)
  - "Join Game" button
  - Waiting state: "Looking for game..."
- [ ] 5.5 Create AnswerButton component
  ```jsx
  function AnswerButton({ color, shape, text, onClick, disabled }) {
    const shapes = {
      RED: '▲ Triangle',
      BLUE: '● Circle',
      YELLOW: '♦ Diamond',
      GREEN: '■ Square'
    };

    return (
      <button
        onClick={onClick}
        disabled={disabled}
        className={`
          w-full h-20 rounded-lg font-bold text-xl
          flex items-center justify-center gap-3
          transition-all duration-200
          active:scale-95
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}
        `}
        style={{ backgroundColor: ANSWER_COLORS[color] }}
      >
        <span className="text-3xl">{shapes[color].split(' ')[0]}</span>
        <span>{text}</span>
      </button>
    );
  }
  ```
- [ ] 5.6 Implement haptic feedback (mobile)
  ```javascript
  if ('vibrate' in navigator) {
    navigator.vibrate(50);
  }
  ```

#### Phase 3: Host Projector Screen (Priority: P0)
- [ ] 5.7 Create HostGame projector layout
  - Lobby: PIN (100px font), QR code, live player grid
  - Question: Text (40px+), image, timer ring, answer count
  - Reveal: Bar chart (animated), correct answer highlighted
  - Leaderboard: Top 5 with rank change arrows
  - Podium: 3rd → 2nd → 1st reveal sequence
- [ ] 5.8 Create TimerRing component
  ```bash
  npm install framer-motion
  ```
  ```jsx
  import { motion } from 'framer-motion';

  function TimerRing({ timeLimit, elapsed }) {
    const percentage = (elapsed / timeLimit) * 100;
    const circumference = 2 * Math.PI * 45; // radius 45
    const offset = circumference - (percentage / 100) * circumference;

    return (
      <svg width="120" height="120" className="transform -rotate-90">
        <circle
          cx="60" cy="60" r="45"
          fill="none" stroke="#e5e7eb" strokeWidth="8"
        />
        <motion.circle
          cx="60" cy="60" r="45"
          fill="none" stroke="#6366f1" strokeWidth="8"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.5 }}
        />
        <text x="60" y="70" textAnchor="middle" className="text-2xl font-bold fill-current">
          {Math.ceil(timeLimit - elapsed)}
        </text>
      </svg>
    );
  }
  ```
- [ ] 5.9 Create QR code component
  ```bash
  npm install qrcode.react
  ```
  ```jsx
  import { QRCodeSVG } from 'qrcode.react';

  function GameQRCode({ pin }) {
    const url = `${window.location.origin}/join/${pin}`;
    return <QRCodeSVG value={url} size={200} />;
  }
  ```

#### Phase 4: Animations (Priority: P1)
- [ ] 5.10 Leaderboard rank change animation
  ```jsx
  import { AnimatePresence, motion } from 'framer-motion';

  function Leaderboard({ players }) {
    return (
      <div className="space-y-2">
        <AnimatePresence>
          {players.map((player, index) => (
            <motion.div
              key={player.id}
              layout
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 50 }}
              className="flex items-center gap-4 p-4 bg-white rounded-lg shadow"
            >
              <span className="text-3xl font-bold">{index + 1}</span>
              <span className="flex-1">{player.nickname}</span>
              <span className="text-2xl font-bold">{player.score}</span>
              {player.rankChange > 0 && (
                <span className="text-green-500">↑ {player.rankChange}</span>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    );
  }
  ```
- [ ] 5.11 Podium animation
  ```bash
  npm install canvas-confetti
  ```
  ```jsx
  import confetti from 'canvas-confetti';

  function Podium({ topPlayers }) {
    useEffect(() => {
      const sequence = async () => {
        await delay(1000);
        setShow3rd(true);
        await delay(1000);
        setShow2nd(true);
        await delay(1000);
        setShow1st(true);
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      };
      sequence();
    }, []);

    return (
      <div className="flex items-end justify-center gap-8">
        {show2nd && <PodiumPlace rank={2} player={topPlayers[1]} />}
        {show1st && <PodiumPlace rank={1} player={topPlayers[0]} />}
        {show3rd && <PodiumPlace rank={3} player={topPlayers[2]} />}
      </div>
    );
  }
  ```

#### Phase 5: Responsive Design (Priority: P0)
- [ ] 5.12 Test on mobile (360px width)
  - Answer buttons full-width, min 64px height
  - Text readable, no horizontal scroll
- [ ] 5.13 Test on tablet (768px width)
- [ ] 5.14 Test host screen at 1080p (readable from 8m)
  - Question text 40px+
  - PIN 100px+
- [ ] 5.15 Add loading states everywhere
  - Skeletons for quiz list
  - Spinners for AI generation
  - "Connecting..." for socket

#### Phase 6: Polish & Feedback (Priority: P1)
- [ ] 5.16 Add toast notifications
  ```bash
  npm install react-hot-toast
  ```
  - Success: "Quiz saved!", "Game started!"
  - Error: "Failed to join", "Network error"
- [ ] 5.17 Add empty states
  - "No quizzes yet. Create your first quiz!"
  - "No players joined yet."
- [ ] 5.18 Add confirmation modals
  - Delete quiz: "Are you sure?"
  - End game: "Game will end for all players"
- [ ] 5.19 Optimize images
  - Lazy loading
  - Responsive sizes

#### Testing & Polish
- [ ] 5.20 Test on iPhone (Safari)
- [ ] 5.21 Test on Android (Chrome)
- [ ] 5.22 Test on iPad landscape
- [ ] 5.23 Test projector screen on 1080p monitor from 2m away
- [ ] 5.24 Lighthouse audit: Performance > 80

**Estimated Time:** 8-10 hours

---

## 🧪 Integration & Testing (All Team Members)

### Week 2 - Integration Phase
- [ ] 6.1 (A + C) Integrate auth with game launch → only logged-in hosts can launch
- [ ] 6.2 (B + C) Integrate quiz snapshot into game → copy questions on launch
- [ ] 6.3 (C + D) Integrate scoring into answer handler → calculate points correctly
- [ ] 6.4 (C + E) Integrate socket events with UI → all phases work end-to-end
- [ ] 6.5 (D + E) Integrate report with UI → display charts and tables

### Cross-Functional Testing
- [ ] 6.6 (All) End-to-end test: Create quiz → Launch → Join from 3 phones → Play full game → View report
- [ ] 6.7 (C + D) Load test with 300 simulated players
- [ ] 6.8 (All) Fix bugs found during testing
- [ ] 6.9 (All) Code review: Each member reviews another's code
- [ ] 6.10 (All) Prepare viva explanations

---

## 🚀 Deployment & Documentation (All Team Members)

### Final Phase
- [ ] 7.1 (A) Deploy backend to Render/Railway
- [ ] 7.2 (E) Deploy frontend to Vercel/Netlify
- [ ] 7.3 (B) Set up MongoDB Atlas (production cluster)
- [ ] 7.4 (D) Set up Redis Cloud (if using)
- [ ] 7.5 (All) Update README with live URLs
- [ ] 7.6 (All) Create demo video (3-5 min)
  - Host creates quiz with AI
  - Launches game
  - 3 phones join and play
  - Show leaderboard and podium
  - View report
  - One phone disconnects and reconnects
- [ ] 7.7 (All) Update PROMPTS.md with key AI prompts used
- [ ] 7.8 (All) Create Postman collection or API docs
- [ ] 7.9 (All) Final commit and push
- [ ] 7.10 (All) Prepare viva answers

---

## 📊 Progress Tracking

The numbered checkboxes below and above preserve the original work breakdown. The current implementation uses a few equivalent paths, including the native MongoDB driver, in-memory game state, one MongoDB write per revealed round, and CSV generated by the server.

| Scope | Current status |
|---|---|
| 0 and A–D | Foundation, authentication, CRUD and AI drafting, live game, scoring, and reporting are in place. The automated suites cover their core contracts. |
| E | Player and projector views, animations, feedback, and report UI are in place. Device, viewing-distance, and Lighthouse checks require a browser or physical test setup. |
| 6 | Auth, launch, scoring, socket UI, and reports are integrated. CI exercises 300 local socket clients with a database substitute. Repeat the [deployment load check](../../../docs/evaluation.md) against the live environment. |
| 7 | [Setup](../../../SETUP.md), [AI prompt examples](../../../PROMPTS.md), and a [recording sequence](../../../docs/evaluation.md#demo-recording-sequence) are in the repo. Confirm live URLs, Atlas, and the uploaded recording after completing deployment. Redis is optional and the current single-instance design uses in-memory state. |

### Sprint 1: MVP + Foundation (Hours 0-24)
- **Task 0** (A): MVP scaffold → 2 hours
- **Team Parallel Work**:
  - A: Auth foundation → 6 hours
  - B: Quiz CRUD → 6 hours
  - C: Game models + engine → 8 hours
  - D: Scoring service → 4 hours
  - E: Design system + Landing → 6 hours

**Checkpoint:** Can create quiz, launch game, join from phone, answer one question

### Sprint 2: Core Features (Hours 24-48)
- A: Auth UI + protected routes → 4 hours
- B: AI generation → 6 hours
- C: Socket handlers + reconnection → 6 hours
- D: Report generation → 4 hours
- E: Player UI + animations → 6 hours

**Checkpoint:** Full game flow works, AI generates questions, reconnection works

### Sprint 3: Integration & Polish (Hours 48-72)
- All: Integration testing → 8 hours
- All: Bug fixes → 6 hours
- All: UI polish + responsiveness → 4 hours
- C + D: Load testing → 4 hours

**Checkpoint:** 300 players tested, all features work, no major bugs

### Sprint 4: Deployment & Demo (Hours 72-80)
- All: Deploy to production → 4 hours
- All: Demo video recording → 2 hours
- All: Documentation final review → 2 hours

**Checkpoint:** Submitted on time, demo video uploaded, viva ready

---

## 🎯 Definition of Done (Per Task)

A task is "done" when:
✅ Code written and tested locally  
✅ No console errors  
✅ Committed with meaningful message (e.g., `feat(auth): add JWT middleware`)  
✅ Pushed to GitHub (visible to team)  
✅ Works when other team members pull latest code  
✅ Documented (if needed): README updated, .env.example updated  
✅ You can explain how it works (viva prep)  

---

## 🆘 Troubleshooting Guide

### Common Issues

**"MongoDB connection failed"**
- Check MONGO_URI in .env
- If using Atlas, whitelist your IP (0.0.0.0/0 for dev)
- Check network connection

**"Socket not connecting"**
- Check VITE_SOCKET_URL matches backend PORT
- Check CORS in backend server.js
- Open browser DevTools → Network → WS tab

**"Can't pull latest code"**
- Commit your changes: `git add . && git commit -m "wip"`
- Pull: `git pull origin main`
- Resolve conflicts if any

**"Another member's code broke mine"**
- Check their commit message
- Ask them to explain what changed
- Run `npm install` (they might have added dependencies)

**"AI generation not working"**
- Check API key in .env
- Check API quota (free tier limits)
- Check request/response in Network tab
- Try different AI provider (Gemini vs OpenAI)

---

## 📝 Git Workflow

### Branch Strategy (Optional for Exam, Recommended)
```bash
main              # Always deployable
├── feature/auth  # Member A
├── feature/quiz  # Member B
├── feature/game  # Member C
├── feature/score # Member D
└── feature/ui    # Member E
```

### Commit Messages
```
feat(auth): add JWT authentication
fix(game): resolve timer not stopping
docs(readme): update setup instructions
refactor(quiz): extract validation logic
test(score): add unit tests for speed formula
```

### Pull Request Flow (If Time Permits)
1. Create feature branch: `git checkout -b feature/auth`
2. Commit changes: `git commit -m "feat(auth): ..."`
3. Push: `git push origin feature/auth`
4. Create PR on GitHub
5. Another member reviews and approves
6. Merge to main

### Quick Workflow (For Tight Deadline)
1. Everyone commits to `main`
2. Pull before you push: `git pull && git push`
3. Resolve conflicts immediately
4. Communicate in group chat: "Pushing auth changes"

---

## 🎓 Viva Preparation

### Questions You'll Be Asked

**For Member A (Auth):**
- How does bcrypt hashing work? (salt rounds?)
- What's inside a JWT token?
- How do you prevent brute-force login attacks?
- What's the difference between authentication and authorization?

**For Member B (Quiz/AI):**
- How do you extract text from a PDF?
- What's JSON mode in LLM APIs?
- How do you validate AI-generated questions?
- What happens if the AI returns invalid JSON?

**For Member C (Game Engine):**
- What's a state machine?
- How does Socket.io differ from WebSockets?
- How do you prevent race conditions in answer submission?
- What happens if the host disconnects mid-game?

**For Member D (Scoring):**
- Explain the speed-based scoring formula
- What is latency compensation?
- How do you calculate leaderboard ties?
- Why batch writes instead of writing every answer?

**For Member E (UI/UX):**
- Why use shapes + colors (not just colors)?
- How do you make the site responsive?
- What's Framer Motion used for?
- How do you optimize for mobile performance?

**For Everyone:**
- Walk me through the full game flow
- Where is the correct answer stored before REVEAL?
- How does reconnection work?
- What's the hardest bug you fixed?

---

## 🏁 Final Checklist (Before Submission)

### Code Quality
- [ ] No `console.log` in production code
- [ ] No hardcoded secrets (all in .env)
- [ ] ESLint shows 0 errors
- [ ] No unused imports or variables
- [ ] Consistent code formatting

### Functionality
- [ ] All P0 features work
- [ ] No errors in browser console
- [ ] No errors in server logs
- [ ] Can create quiz, launch game, play, see report
- [ ] 300-player load test passes (< 200ms p95)

### Documentation
- [ ] README has setup instructions that work
- [ ] .env.example has all variables with comments
- [ ] PROMPTS.md has 10-20 key prompts
- [ ] Demo video uploaded (3-5 min, all features shown)

### Deployment
- [ ] Backend deployed and accessible
- [ ] Frontend deployed and accessible
- [ ] MongoDB Atlas connected
- [ ] All environment variables set in hosting platforms

### Team
- [ ] All 5 members have commits in git history
- [ ] Each member can explain their part
- [ ] Group chat has work distribution documented

---

## 🎉 You've Got This!

**Remember:**
- Communication is key: Use group chat/Discord actively
- Ask for help early: Don't struggle alone for hours
- Test frequently: Don't wait until the end
- Code review each other: Catch bugs early
- Stay calm during viva: If you wrote it, you can explain it

**Time Management:**
- 20% MVP foundation (Task 0) → 1 member, 2 hours
- 60% Core development (Tasks 1-5) → Parallel, 2-3 days
- 10% Integration & testing → All together, 1 day
- 10% Deployment & demo → All together, 4 hours

**Good luck! 🚀**

---

**Document Version:** 1.0  
**Last Updated:** 2024-01-05  
**Status:** Ready for Execution
