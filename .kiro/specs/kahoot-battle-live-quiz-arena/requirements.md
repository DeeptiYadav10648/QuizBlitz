# Requirements Document

## Kahoot Battle — Live Quiz Arena

### Version 1.0

---

## 1. Project Overview

### 1.1 Executive Summary
Kahoot Battle is a real-time multiplayer quiz platform that enables educators and hosts to create engaging quiz experiences for up to 300 concurrent players. The system supports live game sessions where a teacher projects questions on a screen while students answer from their mobile devices, competing for points based on speed and accuracy with real-time leaderboards and podium rankings.

### 1.2 Problem Statement
Traditional classroom quizzes lack engagement and real-time feedback. Existing solutions like Kahoot are closed-source and expensive. This project aims to build an open-source alternative with:
- **Real-time fan-out**: One host broadcasting to 300+ players simultaneously
- **Server-authoritative timing**: Fair scoring that prevents cheating
- **AI-powered quiz generation**: Create quizzes from topics or PDF documents
- **Anonymous player access**: No signup friction for participants
- **Live engagement**: Leaderboards, streaks, and podium animations

### 1.3 Success Criteria
- Support 300 concurrent players in a single game session
- Answer acknowledgment latency < 200ms (p95)
- Zero dropped answers under full load
- AI generates valid quiz questions with 95%+ accuracy
- Players can reconnect without losing progress
- Complete end-to-end game flow in < 5 minutes

---

## 2. Stakeholders

| Role | Responsibilities | Goals |
|------|------------------|-------|
| **Host (Teacher/Organizer)** | Creates quizzes, launches games, controls flow | Easy quiz creation, engaging gameplay, detailed reports |
| **Player (Student)** | Joins games, answers questions | Fun experience, fair scoring, see own progress |
| **Admin** | Platform management, moderation | Monitor usage, moderate content, manage users |
| **Development Team** | Build and maintain system | Deliver production-grade app, pass evaluation |
| **Evaluators** | Grade the project | Assess code quality, feature completeness, viva performance |

---

## 3. User Roles & Permissions

### 3.1 Host (Registered User)
**Capabilities:**
- Sign up, log in, log out
- Create quizzes manually (4 question types: MCQ, MULTI, TRUE_FALSE, TYPE_ANSWER, POLL)
- Generate quizzes with AI from topic text or uploaded PDF
- Edit and delete own quizzes
- Launch live game sessions with generated PIN + QR code
- Control game flow: start, next question, skip, end
- Lock lobby to prevent new joins
- Kick players or rename them
- View live answer counts and leaderboard
- Access post-game reports with analytics and CSV export
- Copy public quizzes from library to own collection

**Authentication:**
- Email + password with bcrypt hashing
- JWT access tokens (refresh tokens optional P2)
- Role-based authorization

### 3.2 Player (Anonymous User)
**Capabilities:**
- Join game by entering 6-digit PIN
- Choose nickname (2-15 characters, unique per game)
- Answer questions with colored buttons (phone as controller)
- View own result after each question (correct/wrong, points, rank)
- See own streak bonuses
- View final rank on podium
- Reconnect mid-game using stored player token

**Authentication:**
- No account required
- Anonymous player token (32-byte random, hashed in DB)
- Stored in browser localStorage for reconnection

### 3.3 Admin (Registered User)
**Capabilities:**
- View platform metrics (live games count, players online, total quizzes)
- Manage users (view, deactivate, role changes)
- Moderate public quizzes (approve, flag, remove)
- View moderation queue

**Authentication:**
- Same as Host but with elevated role

---

## 4. Functional Requirements

### Priority Levels
- **P0 (Must Have)**: Mandatory for passing the exam
- **P1 (Should Have)**: Required for high marks
- **P2 (Nice to Have)**: Bonus features

---

### FR-1: Authentication & Authorization

#### FR-1.1 Host Registration (P0)
**Description:** Host can create an account with email and password.

**Acceptance Criteria:**
- Email must be valid format and unique
- Password minimum 8 characters, must contain uppercase, lowercase, number, and special character
- Password hashed with bcrypt (salt rounds ≥ 10)
- Returns JWT access token on success
- Error messages: "Email already exists", "Password too weak"

#### FR-1.2 Host Login (P0)
**Description:** Registered host can log in with credentials.

**Acceptance Criteria:**
- Validates email and password against database
- Returns JWT access token (expires in 7 days)
- Implements rate limiting: max 5 attempts per 15 minutes per IP
- Error messages: "Invalid credentials", "Account deactivated"

#### FR-1.3 Protected Routes (P0)
**Description:** Quiz management and game hosting requires authentication.

**Acceptance Criteria:**
- JWT verified on every protected API request
- Invalid/expired token returns 401 Unauthorized
- Missing token returns 401 with "No token provided"
- Role-based checks: Admin-only endpoints return 403 for Host role

#### FR-1.4 Player Anonymous Join (P0)
**Description:** Players join games without accounts using PIN.

**Acceptance Criteria:**
- Player enters 6-digit PIN to find game
- Chooses nickname (validated: 2-15 chars, alphanumeric + underscore)
- System generates 32-byte player token, stores hash in DB
- Returns player token to client (stored in localStorage)
- Error messages: "Game not found", "Nickname taken", "Lobby locked"

---

### FR-2: Quiz Management

#### FR-2.1 Create Quiz (P0)
**Description:** Host can create a new quiz with multiple questions.

**Acceptance Criteria:**
- Quiz has title (required, max 200 chars), description (optional, max 500 chars), cover image (optional)
- Supports 4 question types:
  - **MCQ**: 2-4 options, exactly 1 correct
  - **MULTI**: 2-4 options, multiple correct (partial credit)
  - **TRUE_FALSE**: 2 options (True/False)
  - **TYPE_ANSWER**: Short text, 1+ accepted variants
  - **POLL**: No correct answer, no points
- Each question has: text (max 300 chars), optional image, time limit (5-120s), points multiplier (0x/1x/2x)
- Questions can be reordered via drag-and-drop
- Validation errors shown inline before save
- Quiz saved as PRIVATE by default

#### FR-2.2 Edit Quiz (P0)
**Description:** Host can modify their own quizzes.

**Acceptance Criteria:**
- Only quiz owner can edit
- Cannot edit quiz while game is in ACTIVE status
- Autosave every 5 seconds (debounced)
- Changes reflected immediately in UI
- Can add/remove/reorder questions

#### FR-2.3 Delete Quiz (P0)
**Description:** Host can delete their own quizzes.

**Acceptance Criteria:**
- Only quiz owner can delete
- Cannot delete if game is ACTIVE
- Soft delete or hard delete (design choice)
- Confirmation modal: "Are you sure? This cannot be undone."

#### FR-2.4 Quiz Validation (P0)
**Description:** All quizzes must pass validation before saving.

**Acceptance Criteria:**
- MCQ/TRUE_FALSE: at least 2 options, exactly 1 marked correct
- MULTI: at least 2 options, at least 1 marked correct
- TYPE_ANSWER: at least 1 accepted answer
- Time limit: 5 ≤ seconds ≤ 120
- Points multiplier: 0, 1, or 2
- Cannot save invalid quiz; errors highlighted per question

---

### FR-3: AI-Powered Quiz Generation

#### FR-3.1 Generate from Topic (P0)
**Description:** Host can generate quiz questions using AI by providing a topic.

**Acceptance Criteria:**
- Host enters topic text (max 500 chars)
- Specifies: number of questions (1-20), question types, difficulty (easy/medium/hard)
- Backend calls LLM API (Gemini/OpenAI/Groq) in JSON mode
- AI returns structured JSON array of questions
- Each question validated with Zod schema
- Questions displayed in review screen (not saved yet)
- Host can approve, reject, or edit individual questions

#### FR-3.2 Generate from PDF (P0)
**Description:** Host can upload a PDF document to generate quiz questions.

**Acceptance Criteria:**
- File upload: max 10MB, PDF only (mime type validation)
- Server extracts text using pdf-parse library
- Text trimmed to ~12,000 characters (token limit)
- Text sent to LLM with same prompt structure as topic generation
- Validation and review flow same as FR-3.1
- Error handling: "PDF too large", "Failed to extract text", "AI generation failed"

#### FR-3.3 AI Question Validation (P0)
**Description:** AI-generated questions must pass same validation as manual questions.

**Acceptance Criteria:**
- Same Zod schema applied to AI output
- Invalid questions discarded with error logged
- If fewer than requested questions pass validation, show warning: "Only X/Y questions generated successfully"
- Host reviews ALL questions before saving to quiz

#### FR-3.4 Regenerate Individual Question (P2)
**Description:** Host can regenerate a single question from the AI review screen.

**Acceptance Criteria:**
- "Regenerate" button on each AI-generated question
- Makes new API call with same context but requests 1 question
- Replaces question in review list
- Does not affect other questions

---

### FR-4: Live Game Flow

#### FR-4.1 Launch Game (P0)
**Description:** Host starts a live game session from a quiz.

**Acceptance Criteria:**
- Host clicks "Host Live" on a quiz
- System generates unique 6-digit PIN (not sequential, random)
- PIN is unique among all ACTIVE games
- System generates QR code for the join URL (kahoot.com/join?pin=123456)
- Quiz questions copied into game document (snapshot)
- Game enters LOBBY phase
- Host screen shows: PIN (large text), QR code, live list of joined players
- PIN freed when game ends

#### FR-4.2 Player Join Lobby (P0)
**Description:** Players join using PIN and choose nickname.

**Acceptance Criteria:**
- Player visits landing page, enters 6-digit PIN
- If game not found or ended, show error: "Game not found"
- If game phase ≠ LOBBY and not locked, allow join
- If lobby locked, show error: "Game has started"
- Nickname validation: 2-15 chars, alphanumeric + underscore, unique in this game
- Profanity filter rejects offensive names
- Nickname appears on host projector screen within 500ms
- Error messages: "Nickname taken (try PlayerName2)", "Invalid characters"

#### FR-4.3 Lock Lobby (P1)
**Description:** Host can prevent new players from joining.

**Acceptance Criteria:**
- Host clicks "Lock Lobby" button
- Game field lobbyLocked set to true
- New join attempts return error: "Game has started"
- Already-connected players unaffected

#### FR-4.4 Kick Player (P1)
**Description:** Host can remove a player from the game.

**Acceptance Criteria:**
- Host clicks "Kick" on a player in lobby or during game
- Player document updated: kicked=true, connected=false
- Player's socket disconnected immediately
- Player screen shows: "You were removed from this game"
- Player cannot rejoin with same or different nickname

#### FR-4.5 Start Game (P0)
**Description:** Host starts the quiz after players join.

**Acceptance Criteria:**
- Requires at least 1 player in lobby
- Game phase changes: LOBBY → QUESTION
- First question shown immediately
- Cannot start if already in QUESTION phase

---

### FR-5: Question Phase

#### FR-5.1 Show Question (P0)
**Description:** Server broadcasts question to all players.

**Acceptance Criteria:**
- **Host screen shows:**
  - Question text (40px+ font size)
  - Question image (if present)
  - Timer ring animation (circular countdown)
  - Answer options with colors + labels
  - Live counter: "X / Y answered"
- **Player screen shows:**
  - Colored answer buttons (Red/Blue/Yellow/Green for A/B/C/D)
  - Each button shows shape (triangle/circle/square/diamond) + color
  - Timer ring (synced with host)
  - No question text (players read from projector)
- **Payload sent to players does NOT include:**
  - isCorrect flags
  - acceptedAnswers array
- **Payload includes:**
  - questionIndex, type, text, imageUrl, options (id + text only), timeLimitSec, releasedAt (server timestamp)

#### FR-5.2 Submit Answer (P0)
**Description:** Player submits answer; server validates and scores.

**Acceptance Criteria:**
- Player taps answer button (haptic feedback on mobile)
- Button state changes to "locked" (visual feedback)
- WebSocket event: `answer:submit` with { questionIndex, optionIds, text, clientElapsedMs }
- **Server validation:**
  1. Check phase is QUESTION and questionIndex matches current
  2. Calculate responseMs with latency compensation: `serverReceivedAt - releasedAt - (playerRtt / 2)`
  3. Check answer window: `responseMs ≤ timeLimitMs + gracePeriod (500ms)`
  4. Check deduplication: player hasn't answered this question already (Redis key)
  5. If all pass, mark as answered; otherwise reject with error code
- **Server acknowledgment:**
  - Immediate response: `answer:ack` with { accepted: true } or { accepted: false, code: 'ANSWER_WINDOW_CLOSED' }
- **Scoring:**
  - MCQ/TRUE_FALSE: check if optionId matches correct option
  - TYPE_ANSWER: normalize both strings (trim, lowercase, collapse spaces), check against acceptedAnswers
  - MULTI: partial credit = (correctChosen - wrongChosen) / totalCorrect
  - POLL: no points, streak not broken
  - Calculate points with speed formula
  - Update player score, streak, store answer in memory

#### FR-5.3 Answer Window Enforcement (P0)
**Description:** Server rejects answers submitted after time limit + grace period.

**Acceptance Criteria:**
- Grace period: 500ms after timeLimit to account for network delay
- Late answers return: `{ accepted: false, code: 'ANSWER_WINDOW_CLOSED' }`
- Player screen shows: "Time's up!"
- Late answer does NOT affect score or streak

#### FR-5.4 Latency Compensation (P0)
**Description:** Server adjusts response time based on player's RTT.

**Acceptance Criteria:**
- Player client periodically pings server (every 10s)
- Server measures RTT (round-trip time)
- On answer submit, server calculates: `adjustedResponseMs = serverReceivedAt - releasedAt - (rtt / 2)`
- Ensures fairness: player with 100ms latency not penalized vs 20ms latency

#### FR-5.5 Answer Counter (P0)
**Description:** Host sees live count of answered players.

**Acceptance Criteria:**
- Displayed as "X / Y answered" on host screen
- Updates throttled to max 1 per 500ms (prevents 300 updates/second)
- Uses WebSocket event: `answer:count` to host room only

#### FR-5.6 Early Reveal (P1)
**Description:** Automatically show results when all players have answered.

**Acceptance Criteria:**
- Server tracks: answeredPlayers.size === connectedPlayers.size
- If true before timer expires, cancel timer and trigger REVEAL phase immediately
- Saves waiting time when everyone is done

---

### FR-6: Reveal Phase

#### FR-6.1 Show Correct Answer (P0)
**Description:** Display answer distribution and correct answer(s).

**Acceptance Criteria:**
- Game phase changes: QUESTION → REVEAL
- **Host screen shows:**
  - Animated bar chart of answer distribution (% or count per option)
  - Correct answer(s) highlighted with green checkmark
  - Total correct vs incorrect count
- **Player screen shows:**
  - Personal result: "Correct! +895 points" or "Wrong"
  - Current total score
  - Current streak count
  - Current rank among all players
- WebSocket events:
  - `question:reveal` broadcast to all with { correctIds, distribution }
  - `answer:result` sent individually to each player with { correct, points, streak, rank }

#### FR-6.2 Calculate Distribution (P0)
**Description:** Aggregate all player answers for the chart.

**Acceptance Criteria:**
- Server queries all players' answers for current question
- Counts answers per optionId
- Returns object: `{ "a": 25, "b": 10, "c": 5, "d": 2 }`
- For TYPE_ANSWER: group similar answers, show top 5 responses

---

### FR-7: Leaderboard Phase

#### FR-7.1 Show Leaderboard (P0)
**Description:** Display top 5 players after each question.

**Acceptance Criteria:**
- Game phase changes: REVEAL → LEADERBOARD (auto after 5s, or host clicks Next)
- Skipped after the last question (goes directly to PODIUM)
- **Display:**
  - Rank 1-5 with player nickname
  - Current score
  - Rank change arrows (↑↑ +2, ↑ +1, — same, ↓ -1, ↓↓ -2)
  - Smooth animation of rank changes (Framer Motion)
- Broadcast to all players and host
- Each player also sees their own rank if not in top 5

#### FR-7.2 Leaderboard Tie-Breaking (P0)
**Description:** Handle players with same score.

**Acceptance Criteria:**
- Tie-breaking order:
  1. Higher score
  2. Lower total response time (sum of all responseMs)
  3. Earlier join time
- Consistent ranking across all clients

---

### FR-8: Scoring System

#### FR-8.1 Base Points with Speed Decay (P0)
**Description:** Award points based on correctness and response speed.

**Formula:**
```
basePoints = 1000 × pointsMultiplier
speedFactor = 1 - (responseMs / timeLimitMs) / 2
points = round(basePoints × speedFactor)
```

**Acceptance Criteria:**
- Correct answer at 0s: full points (1000 for 1x, 2000 for 2x)
- Correct answer at half time: 75% points
- Correct answer at full time: 50% points
- Wrong answer: 0 points
- POLL questions: 0 points regardless of answer

**Examples:**
- 20s question, answered correctly in 4.2s: 1000 × (1 - 0.21 / 2) = 895 points
- 20s question, answered correctly in 12s: 1000 × (1 - 0.60 / 2) = 700 points

#### FR-8.2 Streak Bonus (P0)
**Description:** Reward consecutive correct answers.

**Formula:**
```
if (correct && streak ≥ 2) {
  streakBonus = min(100 × (streak - 1), 500)
} else {
  streakBonus = 0
}
```

**Acceptance Criteria:**
- Streak starts at 0
- First correct answer: streak = 1, no bonus
- Second correct answer: streak = 2, bonus = 100
- Third correct answer: streak = 3, bonus = 200
- ... up to max bonus of 500 (streak 6+)
- Wrong answer: streak resets to 0
- POLL questions: streak not affected

#### FR-8.3 Multi-Select Scoring (P0)
**Description:** Partial credit for MULTI questions.

**Formula:**
```
points = basePoints × (correctChosen - wrongChosen) / totalCorrect
points = max(0, points)
```

**Acceptance Criteria:**
- If all correct options chosen and no wrong options: full points
- If some correct + some wrong: partial points (can go negative, clamped to 0)
- If only wrong options: 0 points

**Example:**
- Question has 2 correct options (A, C)
- Player chooses A, C: (2 - 0) / 2 = 100% points
- Player chooses A only: (1 - 0) / 2 = 50% points
- Player chooses A, C, D: (2 - 1) / 2 = 50% points
- Player chooses D: (0 - 1) / 2 = -50% → clamped to 0

---

### FR-9: Podium & End Game

#### FR-9.1 Show Podium (P0)
**Description:** Animated reveal of top 3 players at game end.

**Acceptance Criteria:**
- Game phase changes: REVEAL (last question) → PODIUM
- **Animation sequence:**
  1. 3rd place appears with sound effect (1s delay)
  2. 2nd place appears (1s delay)
  3. 1st place appears with confetti animation (canvas-confetti)
- **Display:**
  - Top 3 players on podium (3rd, 1st, 2nd positions)
  - Each shows: nickname, final score, crown icon for 1st
- Each player receives their own final rank via individual socket event

#### FR-9.2 End Game (P0)
**Description:** Host finalizes the game session.

**Acceptance Criteria:**
- Host clicks "End Game" button
- Game status changes: ACTIVE → ENDED
- Game phase changes to ENDED
- PIN released (set to null, can be reused)
- All answers flushed from Redis to MongoDB (batch write)
- Report generated and available
- All sockets notified: `game:ended`

---

### FR-10: Reports & Analytics

#### FR-10.1 Generate Report (P0)
**Description:** Create detailed analytics after game ends.

**Acceptance Criteria:**
- Report includes:
  - Game metadata: quiz title, host name, date/time, duration
  - Summary: total players, questions, average score, completion rate
  - Per-question stats: accuracy %, avg response time, answer distribution
  - Top 3 hardest questions (lowest accuracy)
  - Per-player table: nickname, score, correct count, avg response time, streak
- Report generated when game phase reaches ENDED
- Stored in database or generated on-demand from game/player data

#### FR-10.2 View Report (P0)
**Description:** Host can view report in web UI.

**Acceptance Criteria:**
- Accessible via /host/reports/:gameId
- Only game host can access (authorization check)
- Displays all report sections with charts (Recharts)
- Summary cards: total players, questions, avg score, completion rate
- Bar chart: accuracy % per question
- Table: player results with sorting (by score, name, accuracy)

#### FR-10.3 Export CSV (P0)
**Description:** Download player results as CSV file.

**Acceptance Criteria:**
- Button: "Download CSV"
- CSV format:
  ```
  Rank,Nickname,Score,Correct,Incorrect,Avg Response Time,Streak
  1,Aditya,8950,10,0,5.2s,10
  2,Meera,8120,9,1,7.8s,6
  ```
- File name: `quiz-title-YYYY-MM-DD.csv`
- Downloads immediately (no email delay)

---

### FR-11: Reconnection & Fault Tolerance

#### FR-11.1 Player Reconnection (P0)
**Description:** Player can rejoin game after disconnect without losing progress.

**Acceptance Criteria:**
- Player's browser stores playerToken in localStorage
- On disconnect (network loss, refresh), player can rejoin via same PIN
- Backend validates playerToken hash
- Player's score, streak, and answers restored from database
- Player rejoins at current game phase
- If in QUESTION phase, sees question with remaining time (can still answer if window open)
- If already answered current question, sees "Waiting for others..."

#### FR-11.2 Host Reconnection (P0)
**Description:** Host can rejoin game control panel after disconnect.

**Acceptance Criteria:**
- Host logs in again, navigates to /host/game/:pin
- Backend validates JWT and game ownership
- Game state restored from in-memory engine or database
- Host can resume control (next, skip, end)
- If host disconnects > 60s, game pauses (timer frozen)
- Players see "Waiting for host..." message

#### FR-11.3 Game Pause on Host Disconnect (P1)
**Description:** Game freezes if host loses connection.

**Acceptance Criteria:**
- Server detects host socket disconnect
- If in QUESTION phase, timer pauses (remaining time saved)
- Broadcast to all players: `game:paused`
- Player screens show: "Waiting for host to reconnect..."
- Host has 60s to reconnect; after that, game auto-ends or remains paused (design choice)

---

### FR-12: Quiz Library

#### FR-12.1 Public Quiz Discovery (P1)
**Description:** Hosts can browse and copy public quizzes.

**Acceptance Criteria:**
- Route: /library
- Lists quizzes with visibility=PUBLIC
- Search by title or description
- Filter by subject
- Each quiz shows: cover image, title, question count, times played, creator name
- Preview button: view questions without editing
- Copy button: duplicates quiz to host's collection (new ownerId, visibility=PRIVATE)

#### FR-12.2 Publish Quiz (P1)
**Description:** Host can make their quiz public.

**Acceptance Criteria:**
- Quiz edit screen has "Visibility" toggle: Private / Public
- Public quizzes appear in library
- Cannot unpublish if flagged by admin

---

### FR-13: Admin Features

#### FR-13.1 Platform Metrics (P1)
**Description:** Admin dashboard shows real-time stats.

**Acceptance Criteria:**
- Route: /admin
- Displays:
  - Live games count (status=ACTIVE)
  - Players online count (sum of players in active games)
  - Total quizzes created
  - Total users registered
  - Quiz activity chart (games per day, last 30 days)

#### FR-13.2 User Management (P1)
**Description:** Admin can view and manage users.

**Acceptance Criteria:**
- Table: name, email, role, status (active/deactivated), join date
- Actions: view profile, deactivate account, change role (HOST ↔ ADMIN)
- Search by name or email
- Deactivated users cannot log in

#### FR-13.3 Quiz Moderation (P1)
**Description:** Admin can review and remove public quizzes.

**Acceptance Criteria:**
- Moderation queue shows all public quizzes
- Each quiz has: flag button, remove button, approve button
- Flagged quizzes hidden from library until reviewed
- Removed quizzes set to PRIVATE or deleted

---

### FR-14: Performance Requirements

#### FR-14.1 Load Test - 300 Players (P1)
**Description:** System handles 300 concurrent players in one game.

**Acceptance Criteria:**
- Load test script joins 300 simulated players
- Each player answers every question (random response time 1-15s)
- **Performance metrics:**
  - Join latency: < 2s (time from join request to lobby acknowledgment)
  - Answer ack latency: < 200ms p95 (time from answer submit to ack)
  - Zero dropped answers (all 300 answers recorded)
  - Leaderboard update: < 1s after last player answers
- Load test run with Artillery or custom Node.js script
- Screenshot of results included in submission

#### FR-14.2 Database Optimization (P1)
**Description:** Minimize database writes during active game.

**Acceptance Criteria:**
- Answers stored in Redis during QUESTION phase
- Batch write to MongoDB at REVEAL phase (bulk operation)
- Game state kept in memory, synced to DB at phase transitions
- Leaderboard calculated from memory, not DB queries

#### FR-14.3 Broadcast Throttling (P1)
**Description:** Limit high-frequency updates to prevent overload.

**Acceptance Criteria:**
- Host "X/Y answered" counter updates max every 500ms
- Lobby player list updates batched (max every 500ms)
- Leaderboard sent once per phase transition, not on every answer

---

## 5. Non-Functional Requirements

### NFR-1: Security

#### NFR-1.1 Password Security (P0)
- Passwords hashed with bcrypt (salt rounds ≥ 10)
- No plaintext passwords stored or logged
- Password validation on client and server

#### NFR-1.2 Authentication (P0)
- JWT signed with HS256 algorithm
- JWT secret stored in environment variable (min 32 chars)
- Access token expiry: 7 days
- Refresh tokens: optional (P2)

#### NFR-1.3 Authorization (P0)
- Every protected endpoint checks JWT validity
- Role-based checks: host cannot access admin routes
- Socket handshake validates JWT (host) or player token (player)

#### NFR-1.4 Input Validation (P0)
- All API inputs validated with Zod schemas
- SQL injection prevention: use Mongoose (no raw queries)
- NoSQL injection prevention: express-mongo-sanitize middleware
- XSS prevention: escape user inputs in UI (React does by default)

#### NFR-1.5 Rate Limiting (P0)
- Login endpoint: 5 attempts per 15 minutes per IP
- Join game: 10 joins per minute per IP
- Socket answer submit: max 1 per 500ms per socket

#### NFR-1.6 CORS & Helmet (P0)
- CORS configured for frontend origin only
- Helmet middleware adds security headers
- No secrets (API keys, DB passwords) committed to repo

#### NFR-1.7 File Upload Security (P0)
- Whitelist: PDF, JPEG, PNG only (mime type check)
- Max file size: 10MB
- Files stored on Cloudinary, not local filesystem
- Uploaded files scanned for malware (optional P2)

### NFR-2: Performance

#### NFR-2.1 Response Times (P1)
- REST API: < 500ms p95
- Socket answer ack: < 200ms p95
- Leaderboard calculation: < 1s for 300 players

#### NFR-2.2 Scalability (P1)
- Support 300 players per game (P1 requirement)
- Support 10 concurrent games (30 games = P2 with Redis adapter)

#### NFR-2.3 Database Indexes (P1)
- User: email (unique index)
- Quiz: ownerId + createdAt (compound index)
- Game: pin (unique index), hostId + createdAt, status
- Player: gameId + score (leaderboard queries), gameId + nickname, tokenHash

### NFR-3: Usability

#### NFR-3.1 Responsive Design (P0)
- Mobile-first: player UI optimized for 360px width
- Host screen readable at 1080p from 8 meters (40px+ question text)
- No horizontal scroll on any screen size
- Touch targets ≥ 44px (accessibility guideline)

#### NFR-3.2 Feedback & Loading States (P0)
- Every user action has immediate feedback (< 100ms)
- Loading spinners for async operations (quiz load, AI generation)
- Success toasts: "Quiz saved", "Game started"
- Error toasts: "Failed to join game", "Network error"
- Empty states: "No quizzes yet. Create your first quiz!"

#### NFR-3.3 Accessibility (P1)
- Answer buttons: color + shape (not color only)
- High contrast text (WCAG AA)
- Keyboard navigation for host UI
- Alt text for images

### NFR-4: Reliability

#### NFR-4.1 Error Handling (P0)
- Global error middleware catches unhandled errors
- Consistent error shape in API responses
- No raw stack traces exposed in production
- Errors logged with timestamps (Winston or Pino)

#### NFR-4.2 Data Integrity (P0)
- Quiz snapshot ensures reports match what was played
- Idempotent answer submission (deduplication via Redis)
- Atomic score updates (prevent race conditions)

### NFR-5: Maintainability

#### NFR-5.1 Code Quality (P0)
- ESLint + Prettier configured
- Sensible folder structure (see design doc)
- Reusable components (DRY principle)
- No dead code or commented-out blocks
- Consistent naming: camelCase for variables, PascalCase for components

#### NFR-5.2 Documentation (P0)
- README with setup instructions
- .env.example with all variables documented
- API documentation (Postman collection or inline comments)
- Socket event table in README or separate doc
- PROMPTS.md with key AI prompts used

#### NFR-5.3 Testing (P1)
- Unit tests for scoring logic (Jest)
- Integration tests for game flow (optional but recommended)
- Load test script for 300 players

### NFR-6: Deployment

#### NFR-6.1 Environment Configuration (P0)
- All secrets in .env (never hardcoded)
- .env.example committed (no real secrets)
- Different configs for dev, staging, prod

#### NFR-6.2 Deployment Platform (P0)
- Backend: Render, Railway, or Heroku (WebSocket support required)
- Frontend: Vercel, Netlify, or static hosting
- Database: MongoDB Atlas (free tier)
- Redis: Upstash or Redis Cloud (optional for P1)

#### NFR-6.3 CI/CD (Optional P2)
- Auto-deploy on push to main branch
- Run tests before deployment
- Health check endpoint: GET /health → 200 OK

---

## 6. User Stories

### Epic 1: Quiz Creation
- **US-1.1**: As a host, I want to create a quiz manually so I can customize every question.
- **US-1.2**: As a host, I want to upload a PDF and generate questions with AI so I can save time.
- **US-1.3**: As a host, I want to review AI-generated questions before saving so I can ensure quality.
- **US-1.4**: As a host, I want to reorder questions by dragging so I can organize the flow.

### Epic 2: Live Gameplay
- **US-2.1**: As a host, I want to launch a game with a PIN and QR code so players can join easily.
- **US-2.2**: As a player, I want to join a game with a PIN and nickname so I can participate anonymously.
- **US-2.3**: As a player, I want to answer questions with colored buttons so I can compete for points.
- **US-2.4**: As a player, I want to see my score after each question so I know how I'm doing.
- **US-2.5**: As a host, I want to see a live leaderboard so I can keep the room engaged.

### Epic 3: Scoring & Fairness
- **US-3.1**: As a player, I want faster correct answers to score more points so speed matters.
- **US-3.2**: As a player, I want streak bonuses for consecutive correct answers so consistency is rewarded.
- **US-3.3**: As a player, I want my latency compensated so I'm not penalized for slow internet.

### Epic 4: Reconnection
- **US-4.1**: As a player, I want to reconnect after network loss without losing my score so I can continue playing.
- **US-4.2**: As a host, I want to resume hosting after a disconnect so the game doesn't break.

### Epic 5: Reports
- **US-5.1**: As a host, I want to view a detailed report after the game so I can see what students struggled with.
- **US-5.2**: As a host, I want to export results as CSV so I can analyze data in Excel.

---

## 7. Edge Cases & Error Scenarios

### Edge Case 1: Duplicate Nicknames
**Scenario:** Two players try to join with the same nickname simultaneously.
**Expected:** Second player receives error "Nickname taken (try PlayerName2)".
**Implementation:** Database unique constraint on (gameId, nickname) or check in Redis before allowing join.

### Edge Case 2: Player Refreshes During Question
**Scenario:** Player loses network mid-question, refreshes browser.
**Expected:** Player rejoins with same score, sees current question with remaining time (if not answered yet).
**Implementation:** Player token in localStorage, server checks if already answered before allowing resubmit.

### Edge Case 3: Late Answer After Time-Up
**Scenario:** Player on slow 3G connection; answer arrives 2s after time limit.
**Expected:** Server rejects with "ANSWER_WINDOW_CLOSED"; player sees "Time's up!".
**Implementation:** Server checks `Date.now() ≤ releasedAt + timeLimitMs + graceMs`.

### Edge Case 4: Host Disconnects Mid-Game
**Scenario:** Host's laptop dies during question 5 of 10.
**Expected:** Game pauses; players see "Waiting for host..."; host can resume from phone/another device.
**Implementation:** Game engine pauses timer, stores remaining time, allows host to rejoin via JWT.

### Edge Case 5: All 300 Players Answer in Last Second
**Scenario:** Time almost up, 300 players submit answers within 1s window.
**Expected:** All answers acknowledged within 200ms p95; no answers dropped.
**Implementation:** In-memory answer processing, batched DB writes, throttled host updates.

### Edge Case 6: Player Kicked Then Tries to Rejoin
**Scenario:** Host kicks player; player tries to join again with new nickname.
**Expected:** Join blocked with "You were removed from this game".
**Implementation:** Check player's kicked status by IP or player token hash.

### Edge Case 7: AI Generates Invalid Questions
**Scenario:** LLM returns JSON with 0 correct answers marked for MCQ.
**Expected:** Question discarded during validation; host sees "Only 8/10 questions generated successfully".
**Implementation:** Zod schema validation; filter out invalid questions.

### Edge Case 8: Quiz Edited During Active Game
**Scenario:** Host edits quiz while game is running from another browser tab.
**Expected:** Edit blocked with "Cannot edit quiz during active game" OR edits don't affect active game (snapshot).
**Implementation:** Prefer snapshot approach; game uses deep copy of questions.

### Edge Case 9: Poll Question
**Scenario:** Question type is POLL (no correct answer).
**Expected:** All answers accepted, no points awarded, distribution shown, streak NOT broken.
**Implementation:** `pointsMultiplier = 0`, skip correctness check, don't reset streak.

### Edge Case 10: Player Submits Answer Twice (Spam Click)
**Scenario:** Player clicks answer button twice within 50ms.
**Expected:** First answer accepted, second rejected with "ALREADY_ANSWERED".
**Implementation:** Redis deduplication key: `answer:${gameId}:${playerId}:${qIndex}`, expires in 5 min.

---

## 8. Constraints & Assumptions

### Constraints
- **Free-tier services only**: MongoDB Atlas free tier (512MB), Redis free tier (optional), Cloudinary free tier
- **No paid APIs**: Use free LLM APIs (Gemini, Groq, OpenAI trial credits)
- **Browser compatibility**: Modern browsers only (Chrome, Firefox, Safari, Edge latest 2 versions)
- **Network**: Assumes stable internet for host; handles intermittent player disconnects
- **Exam deadline**: Project must be completed within exam time window

### Assumptions
- Players use smartphones (Android/iOS) or tablets; host uses laptop/desktop
- Host has projector or large screen for question display
- Classroom has Wi-Fi with sufficient bandwidth for 300 devices
- Players are honest (no bot attacks during exam demo; real-world would need CAPTCHA)
- Quiz content is in English (internationalization not required)

---

## 9. Out of Scope (Not Required for P0/P1)

- **User profile pages**: No bio, avatar upload, stats dashboard
- **Social features**: No friend lists, chat, comments on quizzes
- **Paid features**: No subscriptions, premium accounts, monetization
- **Mobile native apps**: Web-only (PWA optional)
- **Offline mode**: Requires internet connection
- **Video/audio questions**: Text and images only
- **Team mode**: Bonus feature (P2)
- **Assignment mode**: Bonus feature (P2)
- **Multi-language support**: English only
- **Email notifications**: No email verification, password reset, game invitations

---

## 10. Success Metrics

### Technical Metrics
- [ ] Load test passes: 300 players, < 200ms p95 answer ack
- [ ] Zero dropped answers under full load
- [ ] All P0 functional requirements implemented
- [ ] Code passes ESLint with 0 errors
- [ ] README setup instructions work on fresh machine

### User Experience Metrics
- [ ] Player can join game in < 10 seconds (PIN entry + nickname)
- [ ] Complete game (10 questions, 42 players) finishes in < 5 minutes
- [ ] Host report loads in < 2 seconds
- [ ] Zero errors in browser console during demo

### Exam Evaluation Metrics
- [ ] All team members can explain their code (viva readiness)
- [ ] Demo video covers all P0 features end-to-end
- [ ] GitHub shows contributions from every team member
- [ ] PROMPTS.md demonstrates effective AI tool usage

---

## 11. Approval & Sign-off

**Document Version:** 1.0  
**Date:** 2024-01-05  
**Status:** Approved for Implementation

This requirements document serves as the contract between stakeholders and the development team. All features listed as P0 (Must Have) are mandatory for project completion. P1 features are required for high marks. P2 features are optional bonuses.

---

**Next Steps:**
1. Review and approve this requirements document
2. Create technical design document (architecture, data models, APIs)
3. Break down into tasks (tasks.md)
4. Begin implementation with foundation (auth, quiz CRUD)
5. Build core game engine and real-time features
6. Integrate AI generation
7. Polish UI/UX and animations
8. Load testing and optimization
9. Deploy and create demo video
10. Prepare for viva (understand every line of code)

---

## Document End
