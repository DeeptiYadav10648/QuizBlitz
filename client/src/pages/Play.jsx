import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Flame,
  PauseCircle,
  Send,
  ShieldAlert,
  Trophy,
  Wifi,
  WifiOff,
  XCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { PLAYER_SESSION_KEY } from '../services/api.js';
import { useSocket } from '../hooks/useSocket.js';
import { useCountdown } from '../hooks/useCountdown.js';
import { soundEffects } from '../utils/soundEffects.js';
import Logo from '../components/common/Logo.jsx';
import Button from '../components/common/Button.jsx';
import Card from '../components/common/Card.jsx';
import Spinner from '../components/common/Spinner.jsx';
import AnswerButton from '../components/game/AnswerButton.jsx';

export default function Play() {
  const navigate = useNavigate();
  const [session] = useState(() => {
    try {
      const raw = localStorage.getItem(PLAYER_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [gameState, setGameState] = useState({
    phase: 'CONNECTING',
    currentIndex: -1,
    score: 0,
    streak: 0,
    paused: false,
    pausedRemainingMs: null,
    question: null,
    submitted: false,
    result: null,
    top: [],
    final: null,
    kicked: false,
    endedReason: null,
    serverOffsetMs: 0
  });

  const [selectedIds, setSelectedIds] = useState([]);
  const [textAnswer, setTextAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [connectError, setConnectError] = useState('');

  const applySnapshot = useCallback(snap => {
    if (!snap) return;
    const serverOffsetMs =
      typeof snap.serverTime === 'number' ? snap.serverTime - Date.now() : 0;

    setGameState(prev => ({
      ...prev,
      phase: snap.phase || prev.phase,
      currentIndex: snap.currentIndex ?? prev.currentIndex,
      score: snap.score ?? prev.score,
      streak: snap.streak ?? prev.streak,
      paused: Boolean(snap.paused),
      pausedRemainingMs:
        typeof snap.remainingMs === 'number' && snap.paused ? snap.remainingMs : null,
      question: snap.question ?? (snap.phase === 'QUESTION' ? prev.question : null),
      submitted: Boolean(snap.submitted),
      result: snap.result ?? (snap.phase === 'QUESTION' ? null : prev.result),
      top: snap.top ?? prev.top,
      final: snap.final ?? prev.final,
      serverOffsetMs
    }));
  }, []);

  const handleSocketConnect = useCallback(
    async socket => {
      if (!session?.pin || !session?.playerToken) return;
      try {
        const res = await socket.timeout(6000).emitWithAck('player:connect', {
          pin: session.pin,
          playerToken: session.playerToken
        });
        if (!res?.success) {
          const code = res?.error?.code || 'CONNECT_FAILED';
          if (code === 'KICKED') {
            localStorage.removeItem(PLAYER_SESSION_KEY);
            setGameState(prev => ({ ...prev, kicked: true }));
            return;
          }
          if (['GAME_NOT_FOUND', 'INVALID_TOKEN'].includes(code)) {
            localStorage.removeItem(PLAYER_SESSION_KEY);
          }
          setConnectError(
            code === 'GAME_NOT_FOUND'
              ? 'This game has ended or no longer exists.'
              : 'Unable to rejoin this session.'
          );
          return;
        }
        setConnectError('');
        applySnapshot(res.data);
      } catch {
        setConnectError('Connection timed out while joining the game.');
      }
    },
    [session, applySnapshot]
  );

  const { socketRef, connected, emitAck } = useSocket({
    enabled: Boolean(session?.pin && session?.playerToken),
    onConnect: handleSocketConnect
  });

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return undefined;

    const onGameState = state => {
      if (state.phase === 'LOBBY' || state.phase === 'QUESTION' || state.phase === 'ENDED') {
        setGameState(prev => ({
          ...prev,
          phase: state.phase,
          currentIndex: state.currentIndex ?? prev.currentIndex,
          paused: Boolean(state.paused),
          serverOffsetMs:
            typeof state.serverTime === 'number'
              ? state.serverTime - Date.now()
              : prev.serverOffsetMs
        }));
      } else {
        setGameState(prev => ({
          ...prev,
          phase: state.phase ?? prev.phase,
          currentIndex: state.currentIndex ?? prev.currentIndex,
          paused: Boolean(state.paused)
        }));
      }
    };

    const onQuestionShow = q => {
      setSelectedIds([]);
      setTextAnswer('');
      setSubmitting(false);
      setGameState(prev => ({
        ...prev,
        phase: 'QUESTION',
        currentIndex: q.index,
        question: q,
        submitted: false,
        result: null,
        paused: false,
        pausedRemainingMs: null
      }));
    };

    const onAnswerAck = ack => {
      if (!ack?.accepted && ack?.code) {
        if (ack.code === 'ANSWER_WINDOW_CLOSED') {
          toast.error("Time's up! Answer window closed.");
        } else if (ack.code !== 'STALE_QUESTION') {
          toast.error(`Submission rejected (${ack.code})`);
        }
      }
    };

    const onAnswerResult = res => {
      setGameState(prev => ({
        ...prev,
        result: res,
        streak: res.streak ?? prev.streak,
        score: prev.score + (res.points || 0)
      }));
    };

    const onQuestionReveal = () => {
      soundEffects.reveal();
      setGameState(prev => ({ ...prev, phase: 'REVEAL' }));
    };

    const onLeaderboard = top => {
      setGameState(prev => ({
        ...prev,
        phase: 'LEADERBOARD',
        top: Array.isArray(top) ? top : []
      }));
    };

    const onPodium = top => {
      setGameState(prev => ({
        ...prev,
        phase: 'PODIUM',
        top: Array.isArray(top) ? top : []
      }));
    };

    const onFinalRank = final => {
      soundEffects.podium();
      setGameState(prev => ({
        ...prev,
        final,
        score: final?.score ?? prev.score
      }));
    };

    const onPaused = payload => {
      setGameState(prev => ({
        ...prev,
        paused: true,
        pausedRemainingMs: payload?.remainingMs ?? null
      }));
    };

    const onResumed = payload => {
      setGameState(prev => ({
        ...prev,
        paused: false,
        pausedRemainingMs: null,
        question:
          prev.question && payload?.deadlineAt
            ? { ...prev.question, deadlineAt: payload.deadlineAt }
            : prev.question
      }));
    };

    const onKicked = () => {
      localStorage.removeItem(PLAYER_SESSION_KEY);
      setGameState(prev => ({ ...prev, kicked: true }));
    };

    const onEnded = payload => {
      localStorage.removeItem(PLAYER_SESSION_KEY);
      setGameState(prev => ({
        ...prev,
        phase: 'ENDED',
        paused: false,
        endedReason: payload?.reason || 'ENDED'
      }));
    };

    socket.on('game:state', onGameState);
    socket.on('question:show', onQuestionShow);
    socket.on('answer:ack', onAnswerAck);
    socket.on('answer:result', onAnswerResult);
    socket.on('question:reveal', onQuestionReveal);
    socket.on('leaderboard', onLeaderboard);
    socket.on('game:podium', onPodium);
    socket.on('final:rank', onFinalRank);
    socket.on('game:paused', onPaused);
    socket.on('game:resumed', onResumed);
    socket.on('kicked', onKicked);
    socket.on('game:ended', onEnded);

    return () => {
      socket.off('game:state', onGameState);
      socket.off('question:show', onQuestionShow);
      socket.off('answer:ack', onAnswerAck);
      socket.off('answer:result', onAnswerResult);
      socket.off('question:reveal', onQuestionReveal);
      socket.off('leaderboard', onLeaderboard);
      socket.off('game:podium', onPodium);
      socket.off('final:rank', onFinalRank);
      socket.off('game:paused', onPaused);
      socket.off('game:resumed', onResumed);
      socket.off('kicked', onKicked);
      socket.off('game:ended', onEnded);
    };
  }, [socketRef]);

  const { remainingSec, remainingMs } = useCountdown({
    deadlineAt: gameState.question?.deadlineAt,
    paused: gameState.paused,
    pausedRemainingMs: gameState.pausedRemainingMs,
    serverOffsetMs: gameState.serverOffsetMs
  });

  const submitAnswer = async payload => {
    if (!gameState.question || gameState.submitted || submitting) return;
    setSubmitting(true);
    try {
      const clientElapsedMs = Math.max(0, Date.now() - gameState.question.releasedAt);
      await emitAck('answer:submit', {
        questionIndex: gameState.question.index,
        clientElapsedMs,
        ...payload
      });
      soundEffects.lockIn();
      setGameState(prev => ({ ...prev, submitted: true }));
    } catch (err) {
      if (err.code === 'ANSWER_WINDOW_CLOSED') {
        toast.error("Time's up!");
      } else {
        toast.error(err.code || 'Could not submit answer');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleChoice = optionId => {
    setSelectedIds([optionId]);
    submitAnswer({ optionIds: [optionId] });
  };

  const toggleMultiChoice = optionId => {
    setSelectedIds(prev =>
      prev.includes(optionId) ? prev.filter(id => id !== optionId) : [...prev, optionId]
    );
  };

  const handleMultiSubmit = () => {
    if (selectedIds.length === 0) return;
    submitAnswer({ optionIds: selectedIds });
  };

  const handleTypeSubmit = e => {
    e.preventDefault();
    const clean = textAnswer.trim();
    if (!clean) return;
    submitAnswer({ text: clean });
  };

  const handleManualSync = async () => {
    try {
      const snap = await emitAck('game:sync', {});
      applySnapshot(snap);
      toast.success('Synced with game server');
    } catch {
      toast.error('Unable to sync right now');
    }
  };

  if (!session?.playerToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <Card className="max-w-md space-y-4 p-7">
          <h1 className="font-display text-2xl font-bold text-white">No Active Player Session</h1>
          <p className="text-sm text-slate-300">
            Enter a 6-digit Game PIN from the projector screen to join a live battle.
          </p>
          <Link to="/">
            <Button className="w-full" size="lg">
              Enter Game PIN
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (gameState.kicked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <Card className="max-w-md space-y-4 border-rose-500/40 p-7">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="font-display text-2xl font-bold text-white">Removed from Game</h1>
          <p className="text-sm text-slate-300">
            The host removed your session from Game #{session.pin}.
          </p>
          <Button onClick={() => navigate('/')} className="w-full" size="lg">
            Back to Home
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#09061E]">
      {/* Compact mobile top bar */}
      <header className="border-b border-white/10 bg-[#0D0829]/90 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
          <Logo to="/" size="sm" />
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-400/30 px-2.5 py-1 text-xs font-bold text-amber-300">
              <Flame className="h-3.5 w-3.5" /> {gameState.streak}
            </span>
            <span className="rounded-full bg-violet-500/20 border border-violet-400/30 px-3 py-1 font-display text-xs font-extrabold text-white">
              {gameState.score.toLocaleString()} pts
            </span>
            <button
              type="button"
              onClick={handleManualSync}
              title="Tap to sync state"
              className={`rounded-full p-1.5 ${
                connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {connected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-6">
        {connectError ? (
          <Card className="space-y-4 p-7 text-center">
            <p className="text-base font-semibold text-rose-300">{connectError}</p>
            <Button onClick={() => navigate('/')} className="w-full">
              Join Another Game
            </Button>
          </Card>
        ) : gameState.phase === 'CONNECTING' ? (
          <Spinner label="Connecting to the live arena..." size="lg" />
        ) : gameState.paused ? (
          <Card className="space-y-4 p-8 text-center">
            <PauseCircle className="mx-auto h-14 w-14 animate-pulse text-amber-300" />
            <h2 className="font-display text-2xl font-bold text-white">Game Paused</h2>
            <p className="text-sm text-slate-300">
              Waiting for the host to reconnect or resume the round...
            </p>
          </Card>
        ) : gameState.phase === 'LOBBY' ? (
          <Card className="space-y-4 p-8 text-center">
            <span className="inline-flex rounded-full bg-emerald-500/20 border border-emerald-400/30 px-4 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200">
              You&apos;re In!
            </span>
            <h1 className="font-display text-3xl font-extrabold text-white">{session.nickname}</h1>
            <p className="text-sm text-slate-300">
              See your nickname on the projector? Waiting for the host to start Game #{session.pin}.
            </p>
            <Spinner label="Waiting for Question 1..." />
          </Card>
        ) : gameState.phase === 'QUESTION' && gameState.question ? (
          gameState.submitted ? (
            <Card className="space-y-4 p-8 text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
              <h2 className="font-display text-2xl font-bold text-white">Answer Locked!</h2>
              <p className="text-sm text-slate-300">
                Keep your eyes on the big screen for the reveal.
              </p>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-slate-200">
                <Clock className="h-3.5 w-3.5" /> {remainingSec}s remaining
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-violet-200">
                <span>
                  Question {gameState.question.index + 1} of {gameState.question.total}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-white">
                  <Clock className="h-3.5 w-3.5 text-amber-300" /> {remainingSec}s
                </span>
              </div>

              <Card className="p-4">
                <p className="font-display text-lg font-bold text-white leading-snug">
                  {gameState.question.text}
                </p>
                {remainingMs <= 0 && (
                  <p className="mt-2 text-xs font-semibold text-amber-300">
                    Closing answer window...
                  </p>
                )}
              </Card>

              {gameState.question.type === 'TYPE_ANSWER' ? (
                <form onSubmit={handleTypeSubmit} className="space-y-3">
                  <input
                    type="text"
                    maxLength={200}
                    autoFocus
                    placeholder="Type your answer..."
                    value={textAnswer}
                    onChange={e => setTextAnswer(e.target.value)}
                    className="h-14 w-full rounded-2xl border border-violet-400/30 bg-white px-4 text-lg font-bold text-slate-900 placeholder-slate-400 outline-none focus:ring-4 focus:ring-violet-500/40"
                  />
                  <Button
                    type="submit"
                    size="lg"
                    loading={submitting}
                    disabled={!textAnswer.trim()}
                    className="h-14 w-full text-base"
                  >
                    <Send className="h-5 w-5" /> Submit Answer
                  </Button>
                </form>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(gameState.question.options || []).map((opt, idx) => (
                      <AnswerButton
                        key={opt.id}
                        index={idx}
                        text={opt.text}
                        selected={selectedIds.includes(opt.id)}
                        disabled={submitting}
                        onClick={() =>
                          gameState.question.type === 'MULTI'
                            ? toggleMultiChoice(opt.id)
                            : handleSingleChoice(opt.id)
                        }
                      />
                    ))}
                  </div>
                  {gameState.question.type === 'MULTI' && (
                    <Button
                      size="lg"
                      loading={submitting}
                      disabled={selectedIds.length === 0}
                      onClick={handleMultiSubmit}
                      className="h-14 w-full text-base"
                    >
                      Submit {selectedIds.length} Selected
                    </Button>
                  )}
                </div>
              )}
            </div>
          )
        ) : gameState.phase === 'REVEAL' ? (
          <Card className="space-y-4 p-8 text-center">
            {!gameState.result ? (
              <>
                <Clock className="mx-auto h-12 w-12 text-slate-400" />
                <h2 className="font-display text-2xl font-bold text-white">Time&apos;s Up!</h2>
                <p className="text-sm text-slate-300">No answer submitted for this round.</p>
              </>
            ) : gameState.result.correct === null ? (
              <>
                <CheckCircle2 className="mx-auto h-12 w-12 text-sky-400" />
                <h2 className="font-display text-2xl font-bold text-white">Poll Recorded</h2>
                <p className="text-sm text-slate-300">Check the projector for live poll results.</p>
              </>
            ) : gameState.result.correct ? (
              <>
                <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
                <h2 className="font-display text-3xl font-extrabold text-emerald-300">
                  Correct! +{gameState.result.points}
                </h2>
                <p className="text-sm text-slate-200">
                  Streak: <span className="font-bold text-amber-300">{gameState.result.streak}</span>{' '}
                  • Current Rank:{' '}
                  <span className="font-bold text-white">#{gameState.result.rank ?? '—'}</span>
                </p>
              </>
            ) : (
              <>
                <XCircle className="mx-auto h-14 w-14 text-rose-400" />
                <h2 className="font-display text-3xl font-extrabold text-rose-300">Not Quite</h2>
                <p className="text-sm text-slate-300">
                  Current Rank:{' '}
                  <span className="font-bold text-white">#{gameState.result.rank ?? '—'}</span> •
                  Keep going!
                </p>
              </>
            )}
          </Card>
        ) : gameState.phase === 'LEADERBOARD' ? (
          <Card className="space-y-4 p-8 text-center">
            <Trophy className="mx-auto h-12 w-12 text-amber-300" />
            <h2 className="font-display text-2xl font-bold text-white">Leaderboard Up!</h2>
            <p className="text-sm text-slate-300">
              You have <span className="font-bold text-white">{gameState.score.toLocaleString()}</span>{' '}
              points. Next question coming up...
            </p>
          </Card>
        ) : (
          <Card className="space-y-5 p-8 text-center">
            <Trophy className="mx-auto h-14 w-14 text-amber-300" />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-widest text-violet-300">
                Final Result
              </p>
              <h1 className="font-display text-4xl font-extrabold text-white">
                {gameState.final?.rank ? `Rank #${gameState.final.rank}` : 'Game Complete'}
              </h1>
              {gameState.final?.total && (
                <p className="text-sm text-slate-300">out of {gameState.final.total} players</p>
              )}
            </div>
            <div className="rounded-2xl border border-amber-400/30 bg-amber-500/15 py-4">
              <p className="text-xs uppercase tracking-wider text-amber-200">Total Score</p>
              <p className="font-display text-3xl font-extrabold text-amber-300">
                {gameState.score.toLocaleString()} pts
              </p>
            </div>
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                localStorage.removeItem(PLAYER_SESSION_KEY);
                navigate('/');
              }}
            >
              Play Another Quiz
            </Button>
          </Card>
        )}
      </main>
    </div>
  );
}
