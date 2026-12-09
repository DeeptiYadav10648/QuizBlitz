# Design Document

## Kahoot Battle — Live Quiz Arena

### Version 1.0

---

## 1. Introduction

### 1.1 Purpose
This document defines the complete end-to-end system architecture for Kahoot Battle, a real-time multiplayer quiz platform that supports 300+ concurrent players per game session. The system enables hosts to create quizzes (manually or AI-generated), launch live games, and players to join anonymously via PIN/QR codes with real-time scoring and leaderboards.

### 1.2 Scope
This design covers:
- Complete MERN stack architecture with Socket.io for real-time communication
- Server-authoritative timing and scoring system
- AI-powered quiz generation from topics and PDFs
- Reconnection handling and fault tolerance
- Performance optimization for 300+ concurrent players
- Security and authentication patterns
- Deployment architecture

### 1.3 Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| Server-authoritative timing | Prevents cheating; ensures fairness across network latency variations |
| In-memory game state (Redis optional) | Sub-200ms answer acknowledgment for 300 players requires hot state |
| Snapshot quiz at launch | Prevents report inconsistency if host edits quiz mid-game |
| Anonymous player tokens | No signup friction; enables reconnection without accounts |
| Batched writes to MongoDB | Reduces DB load; writes answers at REVEAL phase |
| Throttled broadcasts | Limits "X/Y answered" updates to 500ms intervals |

---

## 2. System Architecture Overview

### 2.1 High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER (Browser)                        │
├──────────────────────────┬──────────────────────────────────────────┤
│   Host Web App (React)   │    Player Web App (React - Mobile)       │
│   - Quiz Builder         │    - Join via PIN/QR                     │
│   - Game Control Panel   │    - Answer Interface                    │
│   - Live Host Screen     │    - Score Display                       │
│   - Reports & Analytics  │                                          │
└───────────┬──────────────┴────────────────┬─────────────────────────┘
            │                               │
            │ HTTPS/REST + WebSocket        │ HTTPS/REST + WebSocket
            │                               │
┌───────────▼───────────────────────────────▼─────────────────────────┐
│                     API GATEWAY / LOAD BALANCER                      │
│                      (Nginx / Cloudflare)                            │
└───────────┬──────────────────────────────────────────────────────────┘
            │
            │
┌───────────▼──────────────────────────────────────────────────────────┐
│                        APPLICATION LAYER                              │
│                     Node.js + Express + Socket.io                     │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────┐             │
│  │   REST API   │  │   Socket.io  │  │  Game Engine   │             │
│  │   Routes     │  │   Server     │  │  (State        │             │
│  │              │  │              │  │   Machine)     │             │
│  └──────┬───────┘  └──────┬───────┘  └────────┬───────┘             │
│         │                 │                   │                      │
│  ┌──────▼─────────────────▼───────────────────▼───────┐             │
│  │            Service Layer                           │             │
│  │  - Auth Service      - Game Service                │             │
│  │  - Quiz Service      - Scoring Service             │             │
│  │  - AI Service        - Report Service              │             │
│  │  - Player Service    - Upload Service              │             │
│  └────────────────────────┬───────────────────────────┘             │
│                           │                                          │
└───────────────────────────┼──────────────────────────────────────────┘
                            │
            ┌───────────────┼───────────────┐
            │               │               │
┌───────────▼────┐  ┌───────▼──────┐  ┌────▼────────────┐
│   MongoDB      │  │   Redis      │  │  External APIs   │
│   (Primary DB) │  │   (Cache +   │  │  - AI (Gemini/   │
│                │  │    Hot State)│  │    OpenAI)       │
│  - users       │  │              │  │  - Cloudinary    │
│  - quizzes     │  │  - Active    │  │  - PDF Parser    │
│  - games       │  │    games     │  │                  │
│  - players     │  │  - Sessions  │  │                  │
│  - aijobs      │  │  - Lobby     │  │                  │
└────────────────┘  └──────────────┘  └──────────────────┘
```

### 2.2 Technology Stack

**Frontend:**
- **Framework**: React 18+ with Vite (or Next.js 14+)
- **Styling**: Tailwind CSS
- **State Management**: React Context + Hooks (Zustand for complex state)
- **Real-time**: Socket.io-client
- **UI Components**: Custom components + shadcn/ui
- **Animations**: Framer Motion (leaderboard, podium)
- **Drag & Drop**: dnd-kit (quiz builder)
- **Charts**: Recharts (reports)
- **QR Code**: qrcode.react
- **Effects**: canvas-confetti (podium)

**Backend:**
- **Runtime**: Node.js 18+ LTS
- **Framework**: Express.js
- **Real-time**: Socket.io (with Redis adapter for scaling)
- **Database**: MongoDB with Mongoose ODM
- **Cache**: Redis (optional for P0, recommended for P1)
- **Validation**: Zod
- **Authentication**: bcrypt + JWT
- **File Handling**: Multer + Cloudinary
- **PDF Processing**: pdf-parse
- **Security**: helmet, CORS, express-rate-limit, express-mongo-sanitize

**AI Integration:**
- OpenAI GPT-4 or Gemini 1.5 Pro (JSON mode)
- Groq (fast inference alternative)

**DevOps & Infrastructure:**
- **Deployment**: Render/Railway (backend), Vercel/Netlify (frontend)
- **Database**: MongoDB Atlas (free tier supports 500 connections)
- **Load Testing**: Artillery with socket.io engine
- **Version Control**: Git + GitHub

---

## 3. Component Architecture

### 3.1 Frontend Architecture

#### 3.1.1 Application Structure

```
client/
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   ├── pages/
│   │   ├── Landing.jsx              # Home + PIN entry
│   │   ├── Join.jsx                 # Nickname entry
│   │   ├── Play.jsx                 # Player game screen
│   │   ├── host/
│   │   │   ├── Dashboard.jsx        # Host home
│   │   │   ├── Quizzes.jsx          # Quiz library
│   │   │   ├── QuizBuilder.jsx      # Create/edit quiz
│   │   │   ├── HostGame.jsx         # Projector/control screen
│   │   │   └── Report.jsx           # Post-game analytics
│   │   ├── Library.jsx              # Public quiz library
│   │   └── Admin.jsx                # Admin panel
│   ├── components/
│   │   ├── game/
│   │   │   ├── AnswerButton.jsx
│   │   │   ├── TimerRing.jsx
│   │   │   ├── Leaderboard.jsx
│   │   │   ├── Podium.jsx
│   │   │   └── QuestionDisplay.jsx
│   │   ├── builder/
│   │   │   ├── QuestionEditor.jsx
│   │   │   ├── OptionEditor.jsx
│   │   │   ├── AIGenerateDrawer.jsx
│   │   │   └── QuestionList.jsx
│   │   ├── common/
│   │   │   ├── Navbar.jsx
│   │   │   ├── QRCode.jsx
│   │   │   └── LoadingSpinner.jsx
│   ├── hooks/
│   │   ├── useSocket.js             # WebSocket connection
│   │   ├── useGame.js               # Game state
│   │   ├── useAuth.js               # Authentication
│   │   └── useLatency.js            # RTT measurement
│   ├── contexts/
│   │   ├── AuthContext.jsx
│   │   ├── GameContext.jsx
│   │   └── SocketContext.jsx
│   ├── services/
│   │   ├── api.js                   # Axios instance
│   │   ├── authService.js
│   │   ├── quizService.js
│   │   └── gameService.js
│   └── utils/
│       ├── constants.js
│       ├── validators.js
│       └── formatters.js
```

#### 3.1.2 Key Frontend Components

**HostGame Component (Projector Screen)**
```jsx
// Responsibilities:
// - Display game PIN + QR code in lobby
// - Show question with timer ring
// - Display answer distribution chart
// - Animate leaderboard updates
// - Control game flow (start, next, skip, end)

State Management:
- phase: LOBBY | QUESTION | REVEAL | LEADERBOARD | PODIUM
- currentQuestionIndex: number
- playerCount: number
- answeredCount: number
- timeRemaining: number
```

**Play Component (Player Screen)**
```jsx
// Responsibilities:
// - Minimal UI (phone is a controller)
// - Display colored answer buttons
// - Show waiting states between phases
// - Display personal result after each question
// - Show final rank

State Management:
- phase: synchronized with host
- hasAnswered: boolean
- selectedAnswer: string | null
- score: number
- rank: number
```

**QuizBuilder Component**
```jsx
// Responsibilities:
// - Drag-and-drop question reordering
// - Inline question editing
// - Add/remove options
// - Image upload per question
// - AI generation drawer
// - Real-time validation
// - Autosave

Features:
- Support 4 question types: MCQ, MULTI, TRUE_FALSE, TYPE_ANSWER, POLL
- Time limit: 5-120s per question
- Points multiplier: 0x (poll), 1x (standard), 2x (double)
```

### 3.2 Backend Architecture

#### 3.2.1 Application Structure

```
server/
├── src/
│   ├── server.js                    # Express + Socket.io setup
│   ├── config/
│   │   ├── db.js                    # MongoDB connection
│   │   ├── redis.js                 # Redis connection
│   │   └── constants.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Quiz.js
│   │   ├── Game.js
│   │   ├── Player.js
│   │   └── AIJob.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── quiz.routes.js
│   │   ├── game.routes.js
│   │   ├── ai.routes.js
│   │   ├── library.routes.js
│   │   └── admin.routes.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── quizController.js
│   │   ├── gameController.js
│   │   ├── aiController.js
│   │   └── adminController.js
│   ├── services/
│   │   ├── authService.js
│   │   ├── quizService.js
│   │   ├── gameService.js
│   │   ├── scoringService.js
│   │   ├── aiService.js
│   │   ├── reportService.js
│   │   └── uploadService.js
│   ├── realtime/
│   │   ├── game.engine.js           # Core state machine
│   │   ├── host.handlers.js         # Host socket events
│   │   ├── player.handlers.js       # Player socket events
│   │   └── lobby.manager.js         # Lobby state
│   ├── middlewares/
│   │   ├── auth.middleware.js
│   │   ├── validate.middleware.js
│   │   ├── error.middleware.js
│   │   └── rateLimit.middleware.js
│   ├── validators/
│   │   ├── auth.validator.js
│   │   ├── quiz.validator.js
│   │   └── game.validator.js
│   └── utils/
│       ├── jwt.js
│       ├── pin.generator.js
│       ├── profanity.filter.js
│       └── latency.calculator.js
├── scripts/
│   └── seed.js                      # Database seeding
└── tests/
    ├── unit/
    └── integration/
```

---

## 4. Data Models

### 4.1 MongoDB Schema Definitions

#### 4.1.1 User Schema
```javascript
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  passwordHash: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['HOST', 'ADMIN'],
    default: 'HOST'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes
userSchema.index({ email: 1 });
```

#### 4.1.2 Quiz Schema
```javascript
const quizSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    maxlength: 200
  },
  description: {
    type: String,
    maxlength: 500
  },
  coverUrl: {
    type: String
  },
  visibility: {
    type: String,
    enum: ['PRIVATE', 'PUBLIC'],
    default: 'PRIVATE'
  },
  subject: {
    type: String,
    maxlength: 50
  },
  questions: [{
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      auto: true
    },
    type: {
      type: String,
      enum: ['MCQ', 'MULTI', 'TRUE_FALSE', 'TYPE_ANSWER', 'POLL'],
      required: true
    },
    text: {
      type: String,
      required: true,
      maxlength: 300
    },
    imageUrl: String,
    options: [{
      id: String,
      text: String,
      isCorrect: Boolean
    }],
    acceptedAnswers: [String], // For TYPE_ANSWER
    timeLimitSec: {
      type: Number,
      min: 5,
      max: 120,
      default: 20
    },
    pointsMultiplier: {
      type: Number,
      enum: [0, 1, 2],
      default: 1
    },
    order: Number
  }],
  timesPlayed: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes
quizSchema.index({ ownerId: 1, createdAt: -1 });
quizSchema.index({ visibility: 1, subject: 1 });
```

#### 4.1.3 Game Schema
```javascript
const gameSchema = new mongoose.Schema({
  quizId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Quiz',
    required: true
  },
  hostId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  pin: {
    type: String,
    required: true,
    unique: true,
    sparse: true // Allows multiple null values after game ends
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'ENDED'],
    default: 'ACTIVE'
  },
  phase: {
    type: String,
    enum: ['LOBBY', 'QUESTION', 'REVEAL', 'LEADERBOARD', 'PODIUM', 'ENDED'],
    default: 'LOBBY'
  },
  currentIndex: {
    type: Number,
    default: -1
  },
  quizSnapshot: {
    // Deep copy of quiz.questions at launch time
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  lobbyLocked: {
    type: Boolean,
    default: false
  },
  startedAt: Date,
  endedAt: Date,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes
gameSchema.index({ pin: 1 });
gameSchema.index({ hostId: 1, createdAt: -1 });
gameSchema.index({ status: 1 });
```

#### 4.1.4 Player Schema
```javascript
const playerSchema = new mongoose.Schema({
  gameId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Game',
    required: true
  },
  nickname: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 15
  },
  tokenHash: {
    type: String,
    required: true
  },
  score: {
    type: Number,
    default: 0
  },
  streak: {
    type: Number,
    default: 0
  },
  answers: [{
    qIndex: Number,
    optionIds: [String],
    text: String,
    correct: Boolean,
    points: Number,
    responseMs: Number,
    answeredAt: Date
  }],
  connected: {
    type: Boolean,
    default: true
  },
  kicked: {
    type: Boolean,
    default: false
  },
  joinedAt: {
    type: Date,
    default: Date.now
  }
});

// Compound indexes
playerSchema.index({ gameId: 1, nickname: 1 });
playerSchema.index({ gameId: 1, score: -1 }); // For leaderboard queries
playerSchema.index({ tokenHash: 1 });
```

#### 4.1.5 AIJob Schema
```javascript
const aiJobSchema = new mongoose.Schema({
  hostId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  source: {
    type: String,
    enum: ['TOPIC', 'PDF'],
    required: true
  },
  topicText: String,
  pdfUrl: String,
  status: {
    type: String,
    enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
    default: 'PENDING'
  },
  draftQuestions: {
    type: mongoose.Schema.Types.Mixed
  },
  error: String,
  tokensUsed: Number,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes
aiJobSchema.index({ hostId: 1, createdAt: -1 });
```

### 4.2 Redis Data Structures (Hot State)

```javascript
// Active game state (in-memory)
redis.set(`game:${gameId}:state`, JSON.stringify({
  phase: 'QUESTION',
  currentIndex: 2,
  questionReleasedAt: 1704500000000,
  timeLimitMs: 20000,
  graceMs: 500,
  connected: 42,
  answered: 37
}));

// Player live state
redis.hset(`game:${gameId}:players`, playerId, JSON.stringify({
  nickname: 'Aditya',
  score: 2450,
  streak: 3,
  rtt: 85,
  lastSeen: Date.now()
}));

// Lobby nicknames
redis.sadd(`game:${gameId}:lobby`, 'Aditya', 'Meera', 'Kunal');

// Answer deduplication
redis.set(`answer:${gameId}:${playerId}:${qIndex}`, '1', 'EX', 300);
```

---

## 5. Core System Components

### 5.1 Game Engine (State Machine)

The game engine is the heart of the system. It manages game phases, server-side timers, and coordinates all game events.

#### 5.1.1 Game Engine Class (Pseudocode)

```javascript
class LiveGame {
  constructor(gameId, quizSnapshot, emitter) {
    this.gameId = gameId;
    this.quiz = quizSnapshot;
    this.emitter = emitter; // Injected event emitter for testing
    this.phase = 'LOBBY';
    this.currentIndex = -1;
    this.questionTimer = null;
    this.phaseTimer = null;
    this.paused = false;
    this.connectedPlayers = new Set();
    this.answeredPlayers = new Set();
  }

  // Phase transitions
  async startGame() {
    if (this.phase !== 'LOBBY') throw new Error('Invalid phase');
    if (this.connectedPlayers.size === 0) throw new Error('No players');
    
    this.phase = 'QUESTION';
    this.currentIndex = 0;
    await this.showQuestion();
  }

  async showQuestion() {
    const question = this.quiz.questions[this.currentIndex];
    this.answeredPlayers.clear();
    
    const payload = {
      index: this.currentIndex,
      total: this.quiz.questions.length,
      type: question.type,
      text: question.text,
      imageUrl: question.imageUrl,
      options: question.options.map(opt => ({
        id: opt.id,
        text: opt.text
        // NO isCorrect field sent to players!
      })),
      timeLimitSec: question.timeLimitSec,
      releasedAt: Date.now()
    };
    
    this.emitter.emit('question:show', payload);
    
    // Start server timer
    this.questionTimer = setTimeout(() => {
      this.onTimerExpired();
    }, question.timeLimitSec * 1000 + ANSWER_GRACE_MS);
  }

  onTimerExpired() {
    if (this.phase === 'QUESTION') {
      this.reveal();
    }
  }

  async reveal() {
    clearTimeout(this.questionTimer);
    this.phase = 'REVEAL';
    
    const question = this.quiz.questions[this.currentIndex];
    
    // Calculate answer distribution
    const players = await Player.find({ 
      gameId: this.gameId,
      'answers.qIndex': this.currentIndex
    });
    
    const distribution = this.calculateDistribution(players, question);
    
    // Broadcast reveal to all
    this.emitter.emit('question:reveal', {
      correctIds: question.options
        .filter(opt => opt.isCorrect)
        .map(opt => opt.id),
      distribution
    });
    
    // Send personal results to each player
    for (const player of players) {
      const answer = player.answers.find(a => a.qIndex === this.currentIndex);
      this.emitter.emitToPlayer(player._id, 'answer:result', {
        correct: answer?.correct || false,
        points: answer?.points || 0,
        streak: player.streak,
        rank: await this.calculateRank(player._id)
      });
    }
    
    // Auto-advance to leaderboard after 5s
    this.phaseTimer = setTimeout(() => {
      this.showLeaderboard();
    }, 5000);
  }

  async showLeaderboard() {
    clearTimeout(this.phaseTimer);
    
    // Skip leaderboard after last question
    if (this.currentIndex === this.quiz.questions.length - 1) {
      this.showPodium();
      return;
    }
    
    this.phase = 'LEADERBOARD';
    
    const topPlayers = await Player.find({ gameId: this.gameId })
      .sort({ score: -1, 'answers.responseMs': 1 })
      .limit(5)
      .select('nickname score streak');
    
    this.emitter.emit('leaderboard', topPlayers);
  }

  async nextQuestion() {
    if (this.currentIndex >= this.quiz.questions.length - 1) {
      throw new Error('No more questions');
    }
    
    this.currentIndex++;
    this.phase = 'QUESTION';
    await this.showQuestion();
  }

  async showPodium() {
    this.phase = 'PODIUM';
    
    const topPlayers = await Player.find({ gameId: this.gameId })
      .sort({ score: -1, 'answers.responseMs': 1 })
      .limit(3)
      .select('nickname score');
    
    this.emitter.emit('game:podium', topPlayers);
    
    // Each player also gets their own rank
    const allPlayers = await Player.find({ gameId: this.gameId })
      .sort({ score: -1 });
    
    allPlayers.forEach((player, index) => {
      this.emitter.emitToPlayer(player._id, 'final:rank', {
        rank: index + 1,
        total: allPlayers.length
      });
    });
  }

  async endGame() {
    clearTimeout(this.questionTimer);
    clearTimeout(this.phaseTimer);
    this.phase = 'ENDED';
    
    await Game.findByIdAndUpdate(this.gameId, {
      status: 'ENDED',
      phase: 'ENDED',
      endedAt: Date.now(),
      pin: null // Free up PIN
    });
    
    this.emitter.emit('game:ended');
  }

  // Early reveal optimization
  checkEarlyReveal() {
    if (this.answeredPlayers.size === this.connectedPlayers.size) {
      clearTimeout(this.questionTimer);
      this.reveal();
    }
  }

  // Pause/resume for host disconnection
  pause() {
    this.paused = true;
    clearTimeout(this.questionTimer);
    clearTimeout(this.phaseTimer);
    this.emitter.emit('game:paused');
  }

  resume() {
    this.paused = false;
    this.emitter.emit('game:resumed');
    // Restart timers with remaining time
  }
}
```

### 5.2 Scoring Service

#### 5.2.1 Core Scoring Algorithm

```javascript
class ScoringService {
  /**
   * Calculate points for a player's answer
   * @param {Object} params
   * @param {boolean} params.correct - Whether answer is correct
   * @param {number} params.responseMs - Server-measured response time
   * @param {number} params.timeLimitMs - Question time limit
   * @param {number} params.pointsMultiplier - 0 (poll), 1 (standard), 2 (double)
   * @param {number} params.streak - Current streak before this answer
   * @returns {Object} { points, streakBonus, newStreak }
   */
  calculatePoints({ correct, responseMs, timeLimitMs, pointsMultiplier, streak }) {
    if (!correct || pointsMultiplier === 0) {
      return {
        points: 0,
        streakBonus: 0,
        newStreak: 0
      };
    }

    // Base points with speed decay
    const basePoints = 1000 * pointsMultiplier;
    const speedFactor = 1 - (responseMs / timeLimitMs) / 2;
    const points = Math.round(basePoints * Math.max(0, speedFactor));

    // Streak bonus (from 2nd correct answer onwards)
    const newStreak = streak + 1;
    const streakBonus = newStreak >= 2 
      ? Math.min(100 * (newStreak - 1), 500)
      : 0;

    return {
      points: points + streakBonus,
      streakBonus,
      newStreak
    };
  }

  /**
   * Latency compensation
   * Adjusts response time by subtracting half RTT
   */
  compensateLatency(clientElapsedMs, playerRtt, releasedAt) {
    const serverReceivedAt = Date.now();
    const rawResponseMs = serverReceivedAt - releasedAt;
    const compensatedMs = rawResponseMs - (playerRtt / 2);
    
    return Math.max(0, compensatedMs);
  }

  /**
   * Validate answer window
   */
  isAnswerValid(releasedAt, timeLimitMs, graceMs = 500) {
    const now = Date.now();
    const deadline = releasedAt + timeLimitMs + graceMs;
    return now <= deadline;
  }

  /**
   * MULTI question scoring
   * Partial credit based on correct vs wrong choices
   */
  calculateMultiPoints({ 
    correctChosen, 
    wrongChosen, 
    totalCorrect, 
    basePoints 
  }) {
    const ratio = (correctChosen - wrongChosen) / totalCorrect;
    return Math.max(0, Math.round(basePoints * ratio));
  }

  /**
   * TYPE_ANSWER normalization
   */
  normalizeTypeAnswer(text) {
    return text
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' '); // Collapse multiple spaces
  }

  checkTypeAnswer(userAnswer, acceptedAnswers) {
    const normalized = this.normalizeTypeAnswer(userAnswer);
    return acceptedAnswers.some(accepted => 
      this.normalizeTypeAnswer(accepted) === normalized
    );
  }
}
```

### 5.3 Socket.io Event Handlers

#### 5.3.1 Player Handlers

```javascript
// player.handlers.js
export function setupPlayerHandlers(io, socket) {
  
  // Join game
  socket.on('player:connect', async ({ pin, playerToken }) => {
    try {
      const game = await Game.findOne({ pin, status: 'ACTIVE' });
      if (!game) {
        return socket.emit('error', { code: 'GAME_NOT_FOUND' });
      }

      let player;
      
      // Reconnection
      if (playerToken) {
        player = await Player.findOne({
          gameId: game._id,
          tokenHash: hashToken(playerToken)
        });
        
        if (!player) {
          return socket.emit('error', { code: 'INVALID_TOKEN' });
        }
        
        player.connected = true;
        await player.save();
      }

      // Join Socket.io room
      socket.join(`game:${game._id}`);
      socket.data.gameId = game._id;
      socket.data.playerId = player._id;

      // Send current game state
      const gameEngine = getGameEngine(game._id);
      socket.emit('game:state', {
        phase: gameEngine.phase,
        currentIndex: gameEngine.currentIndex,
        score: player.score,
        streak: player.streak
      });

      // If in QUESTION phase, resend question
      if (gameEngine.phase === 'QUESTION') {
        socket.emit('question:show', gameEngine.getCurrentQuestion());
      }

    } catch (error) {
      logger.error('Player connect error:', error);
      socket.emit('error', { code: 'SERVER_ERROR' });
    }
  });

  // Submit answer
  socket.on('answer:submit', async ({ questionIndex, optionIds, text, clientElapsedMs }) => {
    try {
      const { gameId, playerId } = socket.data;
      
      const gameEngine = getGameEngine(gameId);
      const question = gameEngine.quiz.questions[questionIndex];
      const player = await Player.findById(playerId);

      // Validate phase
      if (gameEngine.phase !== 'QUESTION' || gameEngine.currentIndex !== questionIndex) {
        return socket.emit('answer:ack', { 
          accepted: false, 
          code: 'INVALID_PHASE' 
        });
      }

      // Check answer window
      const responseMs = scoringService.compensateLatency(
        clientElapsedMs,
        player.rtt || 0,
        gameEngine.questionReleasedAt
      );

      if (!scoringService.isAnswerValid(
        gameEngine.questionReleasedAt, 
        question.timeLimitSec * 1000
      )) {
        return socket.emit('answer:ack', { 
          accepted: false, 
          code: 'ANSWER_WINDOW_CLOSED' 
        });
      }

      // Deduplication check
      const answerKey = `answer:${gameId}:${playerId}:${questionIndex}`;
      const alreadyAnswered = await redis.get(answerKey);
      
      if (alreadyAnswered) {
        return socket.emit('answer:ack', { 
          accepted: false, 
          code: 'ALREADY_ANSWERED' 
        });
      }

      // Mark as answered (5min expiry)
      await redis.set(answerKey, '1', 'EX', 300);

      // Check correctness
      let correct = false;
      if (question.type === 'MCQ' || question.type === 'TRUE_FALSE') {
        const correctOption = question.options.find(opt => opt.isCorrect);
        correct = optionIds[0] === correctOption.id;
      } else if (question.type === 'TYPE_ANSWER') {
        correct = scoringService.checkTypeAnswer(text, question.acceptedAnswers);
      } else if (question.type === 'MULTI') {
        // Multi-select logic
        const correctIds = question.options
          .filter(opt => opt.isCorrect)
          .map(opt => opt.id);
        const correctChosen = optionIds.filter(id => correctIds.includes(id)).length;
        const wrongChosen = optionIds.length - correctChosen;
        correct = correctChosen === correctIds.length && wrongChosen === 0;
      }

      // Calculate points
      const { points, streakBonus, newStreak } = scoringService.calculatePoints({
        correct,
        responseMs,
        timeLimitMs: question.timeLimitSec * 1000,
        pointsMultiplier: question.pointsMultiplier,
        streak: player.streak
      });

      // Update player (write to hot state, batch to DB at REVEAL)
      await redis.hset(`game:${gameId}:answers:${questionIndex}`, playerId, JSON.stringify({
        optionIds,
        text,
        correct,
        points,
        responseMs
      }));

      player.score += points;
      player.streak = newStreak;
      player.answers.push({
        qIndex: questionIndex,
        optionIds,
        text,
        correct,
        points,
        responseMs,
        answeredAt: new Date()
      });

      // Acknowledge immediately
      socket.emit('answer:ack', { accepted: true });

      // Track answered count
      gameEngine.answeredPlayers.add(playerId.toString());
      
      // Throttled broadcast to host
      throttledHostUpdate(gameEngine);

      // Check early reveal
      gameEngine.checkEarlyReveal();

    } catch (error) {
      logger.error('Answer submit error:', error);
      socket.emit('answer:ack', { accepted: false, code: 'SERVER_ERROR' });
    }
  });

  // Latency ping
  socket.on('ping', (timestamp) => {
    socket.emit('pong', timestamp);
  });

  socket.on('disconnect', async () => {
    const { gameId, playerId } = socket.data;
    if (playerId) {
      await Player.findByIdAndUpdate(playerId, { connected: false });
    }
  });
}

// Throttled host update (max every 500ms)
const throttledHostUpdate = throttle((gameEngine) => {
  gameEngine.emitter.emitToHost('answer:count', {
    answered: gameEngine.answeredPlayers.size,
    total: gameEngine.connectedPlayers.size
  });
}, 500);
```

#### 5.3.2 Host Handlers

```javascript
// host.handlers.js
export function setupHostHandlers(io, socket) {

  socket.on('host:authenticate', async ({ gameId, token }) => {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const game = await Game.findById(gameId);
      
      if (!game || game.hostId.toString() !== decoded.userId) {
        return socket.emit('error', { code: 'UNAUTHORIZED' });
      }

      socket.join(`game:${gameId}`);
      socket.join(`host:${gameId}`);
      socket.data.gameId = gameId;
      socket.data.hostId = decoded.userId;
      socket.data.role = 'HOST';

      // Send current state
      const gameEngine = getGameEngine(gameId);
      socket.emit('game:state', {
        phase: gameEngine.phase,
        currentIndex: gameEngine.currentIndex,
        playerCount: gameEngine.connectedPlayers.size
      });

    } catch (error) {
      socket.emit('error', { code: 'AUTH_FAILED' });
    }
  });

  socket.on('host:start', async () => {
    const { gameId, role } = socket.data;
    if (role !== 'HOST') return;

    const gameEngine = getGameEngine(gameId);
    await gameEngine.startGame();
  });

  socket.on('host:next', async () => {
    const { gameId, role } = socket.data;
    if (role !== 'HOST') return;

    const gameEngine = getGameEngine(gameId);
    await gameEngine.nextQuestion();
  });

  socket.on('host:skip', async () => {
    const { gameId, role } = socket.data;
    if (role !== 'HOST') return;

    const gameEngine = getGameEngine(gameId);
    await gameEngine.reveal();
  });

  socket.on('host:kick', async ({ playerId }) => {
    const { gameId, role } = socket.data;
    if (role !== 'HOST') return;

    await Player.findByIdAndUpdate(playerId, { 
      kicked: true, 
      connected: false 
    });

    // Disconnect player socket
    const playerSocket = io.sockets.sockets.get(playerId);
    if (playerSocket) {
      playerSocket.emit('kicked');
      playerSocket.disconnect(true);
    }
  });

  socket.on('host:lock-lobby', async () => {
    const { gameId, role } = socket.data;
    if (role !== 'HOST') return;

    await Game.findByIdAndUpdate(gameId, { lobbyLocked: true });
    io.to(`game:${gameId}`).emit('lobby:locked');
  });

  socket.on('host:end', async () => {
    const { gameId, role } = socket.data;
    if (role !== 'HOST') return;

    const gameEngine = getGameEngine(gameId);
    await gameEngine.endGame();
  });
}
```

---

## 6. AI Integration Architecture

### 6.1 AI Question Generation Flow

```
┌─────────────┐
│ Host clicks │
│ "Generate   │
│  with AI"   │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────┐
│ Upload PDF or Enter Topic   │
└──────┬──────────────────────┘
       │
       ▼
┌──────────────────────────────┐
│ POST /api/v1/ai/generate     │
│ - multipart/form-data         │
│ - { topic?, pdf?, count,     │
│    types[], difficulty }     │
└──────┬───────────────────────┘
       │
       ▼
┌────────────────────────────────┐
│ Extract Text (server-side)     │
│ - pdf-parse for PDFs           │
│ - Trim to ~12k characters      │
└──────┬─────────────────────────┘
       │
       ▼
┌────────────────────────────────┐
│ Call LLM API (JSON mode)       │
│ - Gemini 1.5 Pro / GPT-4       │
│ - Structured output schema     │
└──────┬─────────────────────────┘
       │
       ▼
┌────────────────────────────────┐
│ Validate with Zod              │
│ - MCQ: ≥2 options, 1 correct   │
│ - Text length limits           │
│ - Required fields              │
└──────┬─────────────────────────┘
       │
       ▼
┌────────────────────────────────┐
│ Return Draft Questions         │
│ { draftQuestions: [...] }      │
└──────┬─────────────────────────┘
       │
       ▼
┌────────────────────────────────┐
│ Host Reviews & Edits           │
│ - Approve/reject each question │
│ - Edit text, options           │
│ - Regenerate individual Qs     │
└──────┬─────────────────────────┘
       │
       ▼
┌────────────────────────────────┐
│ Save to Quiz (manual action)   │
└────────────────────────────────┘
```

### 6.2 AI Service Implementation

```javascript
// aiService.js
class AIService {
  async generateQuestions({ topic, pdfBuffer, count, types, difficulty }) {
    let contextText;

    if (pdfBuffer) {
      // Extract text from PDF
      const pdfData = await pdfParse(pdfBuffer);
      contextText = pdfData.text.substring(0, 12000); // Limit to 12k chars
    } else {
      contextText = `Topic: ${topic}`;
    }

    const prompt = this.buildPrompt(contextText, count, types, difficulty);

    try {
      const response = await this.callLLM(prompt);
      const draftQuestions = JSON.parse(response);

      // Validate each question
      const validated = draftQuestions.map(q => 
        questionSchema.parse(q)
      );

      return validated;

    } catch (error) {
      logger.error('AI generation failed:', error);
      throw new Error('Failed to generate questions');
    }
  }

  buildPrompt(contextText, count, types, difficulty) {
    return `
You are a quiz question generator. Generate ${count} multiple-choice questions based on the following context.

Context:
${contextText}

Requirements:
- Question types: ${types.join(', ')}
- Difficulty: ${difficulty}
- Each MCQ must have 2-4 options with exactly 1 correct answer
- Text length: question ≤ 300 chars, option ≤ 120 chars
- Output as JSON array matching this schema:

{
  "questions": [
    {
      "type": "MCQ",
      "text": "What is...",
      "options": [
        { "id": "a", "text": "...", "isCorrect": false },
        { "id": "b", "text": "...", "isCorrect": true }
      ],
      "timeLimitSec": 20,
      "pointsMultiplier": 1
    }
  ]
}

Return ONLY valid JSON, no markdown or explanation.
`;
  }

  async callLLM(prompt) {
    // Example with Gemini
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-pro',
      generationConfig: { responseMimeType: 'application/json' }
    });

    const result = await model.generateContent(prompt);
    return result.response.text();
  }
}
```

### 6.3 Zod Validation Schema

```javascript
const questionSchema = z.object({
  type: z.enum(['MCQ', 'MULTI', 'TRUE_FALSE', 'TYPE_ANSWER', 'POLL']),
  text: z.string().min(10).max(300),
  imageUrl: z.string().url().optional(),
  options: z.array(z.object({
    id: z.string(),
    text: z.string().max(120),
    isCorrect: z.boolean()
  })).min(2).max(4).refine(
    opts => opts.filter(o => o.isCorrect).length === 1,
    { message: 'Exactly one correct option required for MCQ' }
  ).optional(),
  acceptedAnswers: z.array(z.string()).min(1).optional(),
  timeLimitSec: z.number().min(5).max(120).default(20),
  pointsMultiplier: z.enum([0, 1, 2]).default(1)
});
```

---

## 7. Performance & Scalability

### 7.1 Scaling Strategy

**Current Scale Target: 300 players per game**

#### 7.1.1 Bottleneck Analysis

| Component | Bottleneck | Mitigation |
|-----------|------------|------------|
| Socket.io broadcast | 300 players × frequent events | Throttle host updates, batch messages |
| MongoDB writes | Write every answer immediately | Batch writes at REVEAL phase |
| Leaderboard calculation | Query + sort on every answer | In-memory state, calculate once |
| Answer validation | DB roundtrip per answer | Redis deduplication |

#### 7.1.2 Optimization Techniques

**1. In-Memory Game State**
```javascript
// Store active game state in Redis or Node memory
const gameStates = new Map(); // gameId -> LiveGame instance

function getGameEngine(gameId) {
  if (!gameStates.has(gameId)) {
    // Reconstruct from DB if server restarted
    const game = await Game.findById(gameId);
    const engine = new LiveGame(game._id, game.quizSnapshot, socketEmitter);
    gameStates.set(gameId, engine);
  }
  return gameStates.get(gameId);
}
```

**2. Batched MongoDB Writes**
```javascript
// Don't write every answer immediately
// Collect in memory, flush at REVEAL

class LiveGame {
  async reveal() {
    // ... reveal logic ...

    // Flush all pending answers to MongoDB
    const bulkOps = [];
    this.answeredPlayers.forEach(playerId => {
      const answerData = redis.hget(`game:${gameId}:answers:${qIndex}`, playerId);
      bulkOps.push({
        updateOne: {
          filter: { _id: playerId },
          update: { 
            $push: { answers: answerData },
            $set: { score: newScore, streak: newStreak }
          }
        }
      });
    });

    await Player.bulkWrite(bulkOps);
  }
}
```

**3. Throttled Broadcasts**
```javascript
// Host "X/Y answered" counter updates max every 500ms
const throttledHostUpdate = throttle((gameEngine) => {
  io.to(`host:${gameEngine.gameId}`).emit('answer:count', {
    answered: gameEngine.answeredPlayers.size,
    total: gameEngine.connectedPlayers.size
  });
}, 500);
```

**4. Targeted Emissions**
```javascript
// Don't broadcast personal results to everyone
// Send to specific socket.id

socket.emit('answer:result', { correct, points, rank }); // Only this player

// vs

io.to(`game:${gameId}`).emit('question:reveal', { ... }); // Everyone
```

### 7.2 Load Testing Strategy

```javascript
// loadtest/join-and-answer.js
import { io } from 'socket.io-client';

async function simulatePlayer(pin, nickname) {
  const socket = io('http://localhost:5000');

  socket.emit('player:connect', { pin, playerToken: null });

  socket.on('question:show', ({ index, options, timeLimitSec, releasedAt }) => {
    // Simulate random response time (1-15s)
    const delay = Math.random() * 15000;

    setTimeout(() => {
      const randomOption = options[Math.floor(Math.random() * options.length)];
      socket.emit('answer:submit', {
        questionIndex: index,
        optionIds: [randomOption.id],
        clientElapsedMs: Date.now() - releasedAt
      });
    }, delay);
  });

  return socket;
}

async function runLoadTest() {
  const PIN = '123456';
  const players = [];

  console.log('Spawning 300 players...');
  for (let i = 0; i < 300; i++) {
    players.push(simulatePlayer(PIN, `Player${i}`));
    await sleep(10); // Stagger joins by 10ms
  }

  console.log('All players connected. Waiting for host to start game...');
}

runLoadTest();
```

**Expected Performance Metrics:**
- **Join latency**: < 2s for 300 players
- **Answer acknowledgment**: < 200ms p95
- **Leaderboard update**: < 1s after last answer
- **Zero dropped answers** (idempotency + acks)

---

## 8. Security Architecture

### 8.1 Authentication & Authorization

#### 8.1.1 Host Authentication (JWT)

```javascript
// Registration/Login
POST /api/v1/auth/register
{
  "name": "Ms. Sharma",
  "email": "sharma@school.edu",
  "password": "SecurePass123!"
}

Response:
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc...", // Optional P2
    "user": {
      "id": "...",
      "name": "Ms. Sharma",
      "role": "HOST"
    }
  }
}

// Protected routes use middleware
app.get('/api/v1/quizzes', authMiddleware, quizController.list);

// authMiddleware.js
export async function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { userId, role }
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}
```

#### 8.1.2 Player Authentication (Anonymous Tokens)

```javascript
// Join game
POST /api/v1/games/:pin/join
{
  "nickname": "Aditya"
}

Response:
{
  "success": true,
  "data": {
    "playerToken": "a1b2c3d4...", // 32-byte random token
    "playerId": "...",
    "gameId": "..."
  }
}

// Store hashed token in DB
const playerToken = crypto.randomBytes(32).toString('hex');
const tokenHash = crypto.createHash('sha256').update(playerToken).digest('hex');

await Player.create({
  gameId,
  nickname,
  tokenHash
});

// Return plaintext token to client (store in localStorage)
```

#### 8.1.3 Socket Authentication

```javascript
// Host socket handshake
socket.on('host:authenticate', async ({ gameId, token }) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const game = await Game.findById(gameId);
  
  if (game.hostId.toString() !== decoded.userId) {
    return socket.emit('error', { code: 'UNAUTHORIZED' });
  }

  socket.data.role = 'HOST';
  socket.data.gameId = gameId;
  socket.join(`host:${gameId}`);
});

// Player socket handshake
socket.on('player:connect', async ({ pin, playerToken }) => {
  const game = await Game.findOne({ pin });
  const tokenHash = crypto.createHash('sha256').update(playerToken).digest('hex');
  const player = await Player.findOne({ gameId: game._id, tokenHash });

  if (!player) {
    return socket.emit('error', { code: 'INVALID_TOKEN' });
  }

  socket.data.role = 'PLAYER';
  socket.data.playerId = player._id;
  socket.join(`game:${game._id}`);
});
```

### 8.2 Security Measures

#### 8.2.1 Input Validation & Sanitization

```javascript
// Zod validation for all API inputs
import { z } from 'zod';

const joinGameSchema = z.object({
  nickname: z.string()
    .min(2, 'Nickname too short')
    .max(15, 'Nickname too long')
    .regex(/^[a-zA-Z0-9_]+$/, 'Alphanumeric only')
});

// Profanity filter
import Filter from 'bad-words';
const filter = new Filter();

function validateNickname(nickname) {
  if (filter.isProfane(nickname)) {
    throw new Error('PROFANITY_DETECTED');
  }
  return nickname;
}

// XSS prevention
import mongoSanitize from 'express-mongo-sanitize';
app.use(mongoSanitize()); // Removes $ and . from req.body
```

#### 8.2.2 Rate Limiting

```javascript
import rateLimit from 'express-rate-limit';

// Auth routes: strict limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 5, // 5 attempts
  message: 'Too many login attempts'
});

app.use('/api/v1/auth/login', authLimiter);

// Join game: prevent bot flooding
const joinLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 10, // 10 joins per IP
  keyGenerator: (req) => req.ip
});

app.post('/api/v1/games/:pin/join', joinLimiter, gameController.join);

// Socket rate limiting
const answerLimiter = new Map(); // socketId -> last answer timestamp

socket.on('answer:submit', async (data) => {
  const lastAnswer = answerLimiter.get(socket.id) || 0;
  if (Date.now() - lastAnswer < 500) {
    return socket.emit('error', { code: 'RATE_LIMITED' });
  }
  answerLimiter.set(socket.id, Date.now());

  // ... process answer ...
});
```

#### 8.2.3 CORS & Helmet

```javascript
import helmet from 'helmet';
import cors from 'cors';

app.use(helmet()); // Security headers

app.use(cors({
  origin: process.env.CLIENT_URL,
  credentials: true
}));
```

#### 8.2.4 File Upload Security

```javascript
import multer from 'multer';

const upload = multer({
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

app.post('/api/v1/ai/generate', upload.single('pdf'), aiController.generate);
```

---

## 9. API Specification

### 9.1 REST Endpoints

#### Authentication

```
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/logout
GET  /api/v1/auth/me
```

#### Quizzes

```
GET    /api/v1/quizzes              # List my quizzes
POST   /api/v1/quizzes              # Create quiz
GET    /api/v1/quizzes/:id          # Get quiz
PATCH  /api/v1/quizzes/:id          # Update quiz
DELETE /api/v1/quizzes/:id          # Delete quiz
POST   /api/v1/quizzes/:id/duplicate # Copy quiz
```

#### Games

```
POST   /api/v1/games                # Launch game → { gameId, pin }
POST   /api/v1/games/:pin/join      # Join game → { playerToken }
GET    /api/v1/games/:id/report     # Get report JSON
GET    /api/v1/games/:id/report.csv # Download CSV
```

#### AI Generation

```
POST   /api/v1/ai/generate          # Generate questions
       Body (multipart):
       - topic: string (optional)
       - pdf: file (optional)
       - count: number
       - types: string[] (MCQ, MULTI, etc.)
       - difficulty: string (easy, medium, hard)
```

#### Library

```
GET    /api/v1/library?search=...&subject=... # Public quizzes
```

#### Admin

```
GET    /api/v1/admin/users
PATCH  /api/v1/admin/users/:id
GET    /api/v1/admin/metrics        # Live games count, players online
GET    /api/v1/admin/moderation     # Flagged quizzes
```

### 9.2 Socket.io Events

#### Player → Server

```
player:connect         { pin, playerToken }
answer:submit          { questionIndex, optionIds, text, clientElapsedMs }
ping                   timestamp
```

#### Server → Player

```
game:state             { phase, currentIndex, score, streak }
question:show          { index, total, type, text, imageUrl, options, timeLimitSec, releasedAt }
answer:ack             { accepted: boolean, code? }
answer:result          { correct, points, streak, rank }
question:reveal        { correctIds, distribution }
leaderboard            topPlayers[]
game:podium            topPlayers[]
final:rank             { rank, total }
kicked                 (disconnect)
pong                   timestamp
```

#### Host → Server

```
host:authenticate      { gameId, token }
host:start
host:next
host:skip
host:kick              { playerId }
host:lock-lobby
host:end
```

#### Server → Host

```
game:state             { phase, currentIndex, playerCount }
lobby:players          players[] (batched, max every 500ms)
answer:count           { answered, total }
game:paused
game:resumed
```

---

## 10. Report & Analytics

### 10.1 Report Data Structure

```javascript
{
  "gameId": "...",
  "quizTitle": "Operating Systems Quiz",
  "hostName": "Ms. Sharma",
  "playedAt": "2024-01-05T14:30:00Z",
  "duration": 420, // seconds
  "summary": {
    "totalPlayers": 42,
    "totalQuestions": 10,
    "averageScore": 6240,
    "completionRate": 95.2 // % who answered all questions
  },
  "questionStats": [
    {
      "index": 0,
      "text": "What is deadlock?",
      "correctCount": 38,
      "incorrectCount": 4,
      "accuracy": 90.5,
      "avgResponseTime": 8.4,
      "distribution": {
        "a": 38,
        "b": 2,
        "c": 1,
        "d": 1
      }
    }
  ],
  "hardestQuestions": [
    { "index": 6, "accuracy": 23.8, "text": "..." },
    { "index": 3, "accuracy": 45.2, "text": "..." }
  ],
  "playerResults": [
    {
      "nickname": "Aditya",
      "score": 8950,
      "rank": 1,
      "correctCount": 10,
      "avgResponseTime": 5.2,
      "streak": 10
    }
  ]
}
```

### 10.2 CSV Export Format

```csv
Rank,Nickname,Score,Correct,Incorrect,Avg Response Time,Streak
1,Aditya,8950,10,0,5.2s,10
2,Meera,8120,9,1,7.8s,6
3,Kunal,7850,9,1,8.1s,5
...
```

---

## 11. Deployment Architecture

### 11.1 Production Deployment Diagram

```
                        ┌──────────────────┐
                        │   Users (Web)    │
                        └────────┬─────────┘
                                 │
                                 │ HTTPS
                                 ▼
                    ┌────────────────────────┐
                    │   CDN / Cloudflare     │
                    │   - DDoS protection    │
                    │   - SSL termination    │
                    └────────┬───────────────┘
                             │
                 ┌───────────┴────────────┐
                 │                        │
                 ▼                        ▼
     ┌────────────────────┐   ┌──────────────────┐
     │  Frontend (Vercel)  │   │  Backend (Render)│
     │  - React SPA        │   │  - Node.js       │
     │  - Static hosting   │   │  - Socket.io     │
     └─────────────────────┘   │  - Express API   │
                               └────────┬─────────┘
                                        │
                        ┌───────────────┼──────────────┐
                        │               │              │
                        ▼               ▼              ▼
              ┌──────────────┐  ┌──────────┐  ┌──────────────┐
              │ MongoDB Atlas│  │  Redis   │  │ Cloudinary   │
              │ (Database)   │  │  Cloud   │  │ (Images/PDF) │
              └──────────────┘  └──────────┘  └──────────────┘
```

### 11.2 Environment Variables

```env
# Server
PORT=5000
NODE_ENV=production
CLIENT_URL=https://kahoot-battle.vercel.app

# Database
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/kahoot
REDIS_URL=redis://default:pass@redis-host:6379

# Auth
JWT_SECRET=your-secret-key-min-32-chars
JWT_EXPIRES_IN=7d

# AI
AI_PROVIDER=gemini # or openai, groq
GEMINI_API_KEY=...
OPENAI_API_KEY=...

# File Upload
CLOUDINARY_URL=cloudinary://key:secret@cloud_name

# Game Config
ANSWER_GRACE_MS=500
MAX_PLAYERS_PER_GAME=300
```

### 11.3 Deployment Steps

**Backend (Render/Railway)**
```bash
# 1. Connect GitHub repo
# 2. Auto-deploy on push to main
# 3. Environment variables in dashboard
# 4. Enable WebSocket support

Build Command: npm install
Start Command: npm start
```

**Frontend (Vercel/Netlify)**
```bash
# 1. Connect GitHub repo
# 2. Auto-deploy on push
# 3. Environment variables:
VITE_API_URL=https://api.kahoot-battle.com
VITE_SOCKET_URL=https://api.kahoot-battle.com

Build Command: npm run build
Output Directory: dist
```

---

## 12. Testing Strategy

### 12.1 Unit Tests

```javascript
// scoring.service.test.js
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

  test('applies streak bonus from 2nd correct answer', () => {
    const result = scoringService.calculatePoints({
      correct: true,
      responseMs: 5000,
      timeLimitMs: 20000,
      pointsMultiplier: 1,
      streak: 1 // Already have 1 correct
    });

    expect(result.streakBonus).toBe(100); // (streak - 1) * 100
    expect(result.newStreak).toBe(2);
  });
});
```

### 12.2 Integration Tests

```javascript
// game.flow.test.js
describe('Live Game Flow', () => {
  test('complete game with 3 players', async () => {
    // 1. Create quiz
    const quiz = await Quiz.create({ ... });

    // 2. Launch game
    const game = await gameService.launchGame(quiz._id, hostId);

    // 3. Players join
    const player1 = await gameService.join(game.pin, 'Alice');
    const player2 = await gameService.join(game.pin, 'Bob');
    const player3 = await gameService.join(game.pin, 'Charlie');

    // 4. Start game
    const engine = getGameEngine(game._id);
    await engine.startGame();

    expect(engine.phase).toBe('QUESTION');

    // 5. Players answer
    // ... socket events ...

    // 6. Reveal
    await engine.reveal();

    // 7. Check leaderboard
    const topPlayers = await engine.getLeaderboard();
    expect(topPlayers).toHaveLength(3);
  });
});
```

### 12.3 Load Tests

```bash
# Artillery config
artillery run loadtest/join-and-answer.yml

# Expected output:
# ✓ 300 players joined in 8.2s
# ✓ Answer ack p95: 187ms
# ✓ Zero errors
```

---

## 13. Error Handling

### 13.1 Error Codes

```javascript
const ErrorCodes = {
  // Auth
  UNAUTHORIZED: 'User not authenticated',
  FORBIDDEN: 'Insufficient permissions',
  
  // Game
  GAME_NOT_FOUND: 'Game does not exist or has ended',
  INVALID_PHASE: 'Action not allowed in current phase',
  ANSWER_WINDOW_CLOSED: 'Time limit exceeded',
  ALREADY_ANSWERED: 'Question already answered',
  LOBBY_LOCKED: 'Game has started',
  
  // Player
  NICKNAME_TAKEN: 'Nickname already in use',
  INVALID_TOKEN: 'Player token invalid',
  KICKED: 'You were removed from the game',
  
  // Quiz
  QUIZ_NOT_FOUND: 'Quiz not found',
  VALIDATION_ERROR: 'Input validation failed',
  
  // AI
  AI_GENERATION_FAILED: 'Failed to generate questions',
  
  // System
  RATE_LIMITED: 'Too many requests',
  SERVER_ERROR: 'Internal server error'
};
```

### 13.2 Global Error Handler

```javascript
// middlewares/error.middleware.js
export function errorHandler(err, req, res, next) {
  logger.error(err);

  // Zod validation errors
  if (err instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: err.errors
      }
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid token'
      }
    });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE',
        message: 'Resource already exists'
      }
    });
  }

  // Default 500
  res.status(500).json({
    success: false,
    error: {
      code: 'SERVER_ERROR',
      message: process.env.NODE_ENV === 'production' 
        ? 'Something went wrong' 
        : err.message
    }
  });
}
```

---

## 14. Future Enhancements (Post-P0)

### 14.1 P1 Features (High Priority)

1. **Early Reveal Optimization**: Automatically show results when all connected players have answered
2. **Reconnection**: Players and hosts can rejoin with state preservation
3. **Nickname Validation**: Profanity filter, uniqueness check, host rename/kick
4. **Quiz Library**: Search and copy public quizzes
5. **Admin Panel**: User management, quiz moderation, live metrics
6. **Performance**: Load test with 300 players, optimize to < 200ms p95

### 14.2 P2 Features (Bonus)

1. **Team Mode**: Group players into teams, calculate team scores
2. **Assignment Mode**: Self-paced quizzes with deadlines (async)
3. **SLIDER Question Type**: Numeric range answers
4. **AI Enhancements**: Difficulty levels, Bloom taxonomy tags, regenerate individual questions
5. **Redis Adapter**: Horizontal scaling with multiple server instances
6. **Refresh Tokens**: Long-lived sessions without frequent logins

---

## 15. Development Workflow

### 15.1 Git Workflow

```bash
# Feature branches
git checkout -b feature/game-engine
git commit -m "feat(game): implement state machine"
git push origin feature/game-engine

# Pull request → review → merge to main
```

### 15.2 Commit Message Convention

```
feat(scope): short description

Longer explanation if needed.

Closes #123
```

**Types**: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`

**Scopes**: `auth`, `quiz`, `game`, `ai`, `ui`, `api`

### 15.3 Code Review Checklist

- [ ] All P0 requirements implemented
- [ ] No `isCorrect` sent to players before REVEAL
- [ ] Server-authoritative timing used
- [ ] Input validation on client and server
- [ ] Error handling for all edge cases
- [ ] Responsive UI (mobile + desktop)
- [ ] Load test passes (300 players)
- [ ] README and .env.example complete
- [ ] Demo video recorded

---

## Appendix A: Glossary

| Term | Definition |
|------|------------|
| **Game Engine** | Core state machine managing phases, timers, and game flow |
| **Phase** | Current state of a game (LOBBY, QUESTION, REVEAL, etc.) |
| **Hot State** | In-memory game data for fast access (Redis or Node memory) |
| **Latency Compensation** | Adjusting response time by subtracting RTT/2 |
| **Answer Window** | Time limit + grace period for valid answers |
| **Streak** | Consecutive correct answers; earns bonus points |
| **Player Token** | Anonymous auth token for reconnection |
| **Quiz Snapshot** | Deep copy of quiz questions at game launch |
| **Fan-out** | Broadcasting events to many clients simultaneously |
| **Throttling** | Rate-limiting broadcasts to reduce server load |

---

## Appendix B: Technology Justifications

### Why MERN?
- **React**: Component-based UI, rich ecosystem, fast development with AI tools
- **Express**: Lightweight, flexible, easy Socket.io integration
- **MongoDB**: Flexible schema for quiz questions, embedded arrays
- **Node.js**: JavaScript full-stack, excellent for real-time with Socket.io

### Why Socket.io?
- Built-in reconnection, rooms, acknowledgments
- Production-proven for real-time games (Agar.io, Slither.io)
- Redis adapter for horizontal scaling

### Why Redis (optional)?
- Sub-millisecond reads for hot game state
- Pub/sub for multi-server Socket.io scaling
- TTL for temporary data (answer deduplication)

### Why Server-Authoritative?
- **Prevents cheating**: Client clock manipulation can't fake faster times
- **Ensures fairness**: All players measured against same server clock
- **Enables latency compensation**: Server adjusts for network delay

---

## Appendix C: Common Pitfalls & Solutions

### Pitfall 1: Sending `isCorrect` to Players
**Problem**: Player can inspect WebSocket frame and see correct answer  
**Solution**: Strip `isCorrect` from `question:show` payload; only send in REVEAL

### Pitfall 2: Using Client Timestamp
**Problem**: Player can manipulate device clock to get max points  
**Solution**: Server measures time from `releasedAt` to `receivedAt`

### Pitfall 3: Writing Every Answer to MongoDB
**Problem**: 300 writes/second overwhelms database  
**Solution**: Batch writes at REVEAL phase; keep answers in Redis during question

### Pitfall 4: Broadcasting 300 Personal Results
**Problem**: Each player gets 300 messages (99% irrelevant)  
**Solution**: Use `socket.emit()` for personal, `io.to(room).emit()` for shared

### Pitfall 5: No Reconnection
**Problem**: Player refresh loses all progress  
**Solution**: Player token stored in localStorage; server restores state on reconnect

---

## Document End

**Last Updated**: 2024-01-05  
**Version**: 1.0  
**Status**: Ready for Implementation

---

This design document serves as the single source of truth for the Kahoot Battle project architecture. All implementation must follow these specifications to ensure consistency, security, and performance at scale.
