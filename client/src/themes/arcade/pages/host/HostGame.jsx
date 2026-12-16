import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  Edit2,
  Lock,
  Pause,
  Play,
  SkipForward,
  Square,
  Unlock,
  UserX,
  Users,
  Volume2,
  VolumeX
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../../hooks/useAuth.js';
import { useSocket } from '../../../../hooks/useSocket.js';
import { useCountdown } from '../../../../hooks/useCountdown.js';
import { gameService } from '../../../../services/gameService.js';
import { getAnswerTheme } from '../../utils/colors.js';
import { soundEffects } from '../../../../utils/soundEffects.js';
import Logo from '../../components/common/Logo.jsx';
import Button from '../../components/common/Button.jsx';
import Card from '../../../../components/common/Card.jsx';
import Modal from '../../components/common/Modal.jsx';
import Spinner from '../../../../components/common/Spinner.jsx';
import GameQRCode from '../../../../components/game/GameQRCode.jsx';
import TimerRing from '../../components/game/TimerRing.jsx';
import RevealChart from '../../components/game/RevealChart.jsx';
import Leaderboard from '../../components/game/Leaderboard.jsx';
import Podium from '../../components/game/Podium.jsx';
import ArenaScene from '../../../../components/game/ArenaScene.jsx';
import PlayerBadge from '../../components/game/PlayerBadge.jsx';
import LiveEffects from '../../components/game/LiveEffects.jsx';
import ArcadeMascot from '../../components/game/ArcadeMascot.jsx';
import RoundResponses from '../../../../components/game/RoundResponses.jsx';
import ProjectorModeToggle, { setProjectorOnlyPreference } from '../../../../components/game/ProjectorModeToggle.jsx';

export default function HostGame() {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [state, setState] = useState({
    phase: 'CONNECTING',
    pin: '',
    currentIndex: -1,
    stateVersion: 0,
    paused: false,
    pausedRemainingMs: null,
    locked: false,
    projectorOnly: true,
    players: [],
    question: null,
    answerCount: { answered: 0, total: 0 },
    reveal: null,
    roundResponses: null,
    top: [],
    serverOffsetMs: 0
  });

  const [muted, setMuted] = useState(() => soundEffects.isMuted());
  const [authError, setAuthError] = useState('');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [savingReport, setSavingReport] = useState(false);

  const applySnapshot = useCallback(snap => {
    if (!snap) return;
    const serverOffsetMs =
      typeof snap.serverTime === 'number' ? snap.serverTime - Date.now() : 0;
    setState(prev => (snap.stateVersion < prev.stateVersion ? prev : {
      ...prev,
      phase: snap.phase || prev.phase,
      pin: snap.pin || prev.pin,
      currentIndex: snap.currentIndex ?? prev.currentIndex,
      stateVersion: snap.stateVersion ?? prev.stateVersion,
      paused: Boolean(snap.paused),
      pausedRemainingMs:
        typeof snap.remainingMs === 'number' && snap.paused ? snap.remainingMs : null,
      locked: Boolean(snap.locked),
      projectorOnly:
        typeof snap.projectorOnly === 'boolean' ? snap.projectorOnly : prev.projectorOnly,
      players: snap.players ?? prev.players,
      question: snap.question ?? prev.question,
      reveal: snap.reveal ?? prev.reveal,
      roundResponses: snap.roundResponses ?? null,
      top: snap.top ?? prev.top,
      answerCount: snap.answerCount ?? prev.answerCount,
      serverOffsetMs
    }));
  }, []);

  const handleConnect = useCallback(
    async socket => {
      if (!gameId || !token) return;
      try {
        const res = await socket.timeout(6000).emitWithAck('host:authenticate', {
          gameId,
          token
        });
        if (!res?.success) {
          const code = res?.error?.code || 'UNAUTHORIZED';
          if (code === 'GAME_NOT_FOUND') {
            try {
              const record = await gameService.getById(gameId);
              if (record?.status === 'ENDED') {
                navigate(`/host/reports/${gameId}`, { replace: true });
                return;
              }
            } catch {
              // Fall through to error message.
            }
          }
          setAuthError(`Could not attach to live game (${code}).`);
          return;
        }
        setAuthError('');
        applySnapshot(res.data);
      } catch {
        setAuthError('Timed out connecting to game server.');
      }
    },
    [gameId, token, applySnapshot, navigate]
  );

  const { socketRef, connected, emitAck } = useSocket({
    enabled: Boolean(gameId && token),
    connectionKey: gameId,
    onConnect: handleConnect
  });

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return undefined;

    const onGameState = s => {
      if (s.gameId) {
        applySnapshot(s);
        return;
      }
      setState(prev => ({
        ...prev,
        phase: s.phase ?? prev.phase,
        currentIndex: s.currentIndex ?? prev.currentIndex,
        stateVersion: s.stateVersion ?? prev.stateVersion,
        serverOffsetMs: typeof s.serverTime === 'number' ? s.serverTime - Date.now() : prev.serverOffsetMs,
        paused: s.paused ?? prev.paused,
        locked: s.locked ?? prev.locked,
        projectorOnly: typeof s.projectorOnly === 'boolean' ? s.projectorOnly : prev.projectorOnly
      }));
    };

    const onLobbyPlayers = players => {
      if (!Array.isArray(players)) return;
      setState(prev => ({
        ...prev,
        players,
        answerCount: { ...prev.answerCount, total: players.length }
      }));
    };

    const onQuestionShow = q => {
      setState(prev => ({
        ...prev,
        phase: 'QUESTION',
        currentIndex: q.index,
        question: q,
        reveal: null,
        roundResponses: null,
        paused: false,
        pausedRemainingMs: null,
        answerCount: { answered: 0, total: prev.players.length }
      }));
    };

    const onAnswerCount = count => {
      setState(prev => count.questionIndex === prev.currentIndex ? { ...prev, answerCount: count } : prev);
    };

    const onQuestionReveal = reveal => {
      soundEffects.reveal();
      setState(prev => ({ ...prev, phase: 'REVEAL', reveal }));
    };

    const onRoundResponses = responses => {
      setState(prev => responses.questionIndex === prev.currentIndex
        ? { ...prev, roundResponses: responses } : prev);
    };

    const onLeaderboard = top => {
      setState(prev => ({
        ...prev,
        phase: 'LEADERBOARD',
        top: Array.isArray(top) ? top : []
      }));
    };

    const onPodium = top => {
      setState(prev => ({
        ...prev,
        phase: 'PODIUM',
        top: Array.isArray(top) ? top : []
      }));
    };

    const onPaused = payload => {
      setState(prev => ({
        ...prev,
        paused: true,
        pausedRemainingMs: payload?.remainingMs ?? null,
        stateVersion: payload?.stateVersion ?? prev.stateVersion
      }));
    };

    const onResumed = payload => {
      setState(prev => ({
        ...prev,
        paused: false,
        pausedRemainingMs: null,
        stateVersion: payload?.stateVersion ?? prev.stateVersion,
        question:
          prev.question && payload?.deadlineAt
            ? { ...prev.question, deadlineAt: payload.deadlineAt }
            : prev.question
      }));
    };

    const onEnded = () => {
      setState(prev => ({ ...prev, phase: 'ENDED', paused: false }));
    };

    socket.on('game:state', onGameState);
    socket.on('lobby:players', onLobbyPlayers);
    socket.on('question:show', onQuestionShow);
    socket.on('answer:count', onAnswerCount);
    socket.on('question:reveal', onQuestionReveal);
    socket.on('question:responses', onRoundResponses);
    socket.on('leaderboard', onLeaderboard);
    socket.on('game:podium', onPodium);
    socket.on('game:paused', onPaused);
    socket.on('game:resumed', onResumed);
    socket.on('game:ended', onEnded);

    return () => {
      socket.off('game:state', onGameState);
      socket.off('lobby:players', onLobbyPlayers);
      socket.off('question:show', onQuestionShow);
      socket.off('answer:count', onAnswerCount);
      socket.off('question:reveal', onQuestionReveal);
      socket.off('question:responses', onRoundResponses);
      socket.off('leaderboard', onLeaderboard);
      socket.off('game:podium', onPodium);
      socket.off('game:paused', onPaused);
      socket.off('game:resumed', onResumed);
      socket.off('game:ended', onEnded);
    };
  }, [socketRef, applySnapshot]);

  const { remainingMs } = useCountdown({
    deadlineAt: state.question?.deadlineAt,
    paused: state.paused,
    pausedRemainingMs: state.pausedRemainingMs,
    serverOffsetMs: state.serverOffsetMs
  });

  const runCommand = async (event, payload = {}, useVersion = true) => {
    try {
      const body = {
        requestId: Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16)).join('-'),
        ...(useVersion ? { expectedStateVersion: state.stateVersion } : {}),
        ...payload
      };
      const result = await emitAck(event, body);
      if (typeof result?.stateVersion === 'number') {
        setState(prev => ({ ...prev, stateVersion: Math.max(prev.stateVersion, result.stateVersion) }));
      }
      return result;
    } catch (err) {
      const messages = {
        RATE_LIMITED: 'The controls are updating. Try again in a moment.',
        STALE_STATE: 'The game has moved on. Check the current round and try again.',
        DISCONNECTED: 'Connection lost. Reconnect before sending another command.'
      };
      toast.error(messages[err.code] || err.message || 'Could not complete that action.');
      return null;
    }
  };

  const handleRenameSubmit = async e => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    const res = await runCommand(
      'host:rename',
      { playerId: renameTarget.playerId, nickname: renameValue.trim() },
      false
    );
    if (res) {
      toast.success('Nickname updated');
      setRenameTarget(null);
      setRenameValue('');
    }
  };

  const finishAndOpenReport = async () => {
    setSavingReport(true);
    try {
      if (await runCommand('host:next')) navigate(`/host/reports/${gameId}`);
    } finally {
      setSavingReport(false);
    }
  };

  return (
    <div className="arena-stage min-h-screen flex flex-col">
      {/* Projector Top Control Bar */}
      <header className="arena-navbar border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Logo to="/host/quizzes" size="sm" />
            {state.pin && (
              <span className="rounded-full border border-violet-400/35 bg-violet-500/20 px-3.5 py-1 font-display text-sm font-extrabold tracking-widest text-white">
                PIN: {state.pin.slice(0, 3)} {state.pin.slice(3)}
              </span>
            )}
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
              }`}
            >
              {state.phase === 'ENDED' ? 'Ended' : connected ? 'Live' : 'Reconnecting...'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted(soundEffects.setMuted(!muted))}
              className="rounded-xl border border-white/15 bg-white/10 p-2 text-slate-200 hover:bg-white/15"
              title={muted ? 'Unmute audio cues' : 'Mute audio cues'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            {state.phase === 'LOBBY' && (
              <>
                <ProjectorModeToggle
                  compact
                  value={state.projectorOnly}
                  onChange={async next => {
                    const res = await runCommand('host:projector-mode', { projectorOnly: next });
                    if (res) {
                      setProjectorOnlyPreference(next);
                      toast.success(
                        next
                          ? 'Projector-only mode ON (phones show buttons only)'
                          : 'Questions & choices will show on player devices'
                      );
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => runCommand('host:lock-lobby', { locked: !state.locked })}
                >
                  {state.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {state.locked ? 'Unlock Lobby' : 'Lock Lobby'}
                </Button>
                <Button
                  size="sm"
                  disabled={!state.players.some(p => p.connected)}
                  onClick={() => runCommand('host:start')}
                >
                  <Play className="h-4 w-4" /> Start Game
                </Button>
              </>
            )}

            {state.phase === 'QUESTION' && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => runCommand(state.paused ? 'host:resume' : 'host:pause')}
                >
                  {state.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  {state.paused ? 'Resume' : 'Pause'}
                </Button>
                <Button
                  size="sm"
                  disabled={state.paused}
                  onClick={() => runCommand('host:skip')}
                >
                  <SkipForward className="h-4 w-4" /> Reveal Early
                </Button>
              </>
            )}

            {['REVEAL', 'LEADERBOARD', 'PODIUM'].includes(state.phase) && (
              <Button size="sm" loading={savingReport} onClick={state.phase === 'PODIUM' ? finishAndOpenReport : () => runCommand('host:next')}>
                <SkipForward className="h-4 w-4" />{' '}
                {state.phase === 'PODIUM' ? (savingReport ? 'Saving report…' : 'Finish & Save Report') : 'Next'}
              </Button>
            )}

            {!['CONNECTING', 'ENDED'].includes(state.phase) && (
              <Button size="sm" variant="danger" onClick={() => setConfirmEnd(true)}>
                <Square className="h-3.5 w-3.5" /> End
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        <ArenaScene phase={state.phase} round={state.currentIndex}>
        {authError ? (
          <Card className="mx-auto max-w-md space-y-4 p-7 text-center">
            <p className="text-base font-semibold text-rose-300">{authError}</p>
            <Link to="/host/quizzes" className="arena-btn-primary inline-flex w-full justify-center px-4 py-2.5 font-semibold">
              Back to My Quizzes
            </Link>
          </Card>
        ) : state.phase === 'CONNECTING' ? (
          <Spinner label="Authenticating host projector..." size="lg" />
        ) : state.phase === 'LOBBY' ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <Card className="host-pin-ticket flex min-w-0 flex-col items-center justify-center gap-5 p-6 text-center lg:col-span-5">
              <div className="space-y-1">
                <h1 className="font-display text-2xl font-bold">Join the game</h1>
                <p className="arena-pin font-display font-extrabold">
                  {state.pin ? `${state.pin.slice(0, 3)} ${state.pin.slice(3)}` : '------'}
                </p>
              </div>
              {state.pin && <GameQRCode pin={state.pin} size={180} />}
              <p className="break-all text-sm font-semibold">Enter the PIN at {window.location.host}</p>
              {state.locked && (
                <p className="host-pin-lock rounded-full border px-4 py-1 text-xs font-bold">
                  Lobby Locked — Reconnects Only
                </p>
              )}
            </Card>

            <Card className="host-roster host-live-roster live-stage min-w-0 space-y-4 p-5 lg:col-span-7 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
                  <Users className="h-6 w-6 text-violet-300" /> Players ({state.players.length})
                </h2>
                <span className="live-connected-count" role="status">{state.players.filter(player => player.connected).length} connected</span>
              </div>

              {state.players.length === 0 ? (
                <div className="host-waiting rounded-xl border border-dashed border-white/15 bg-white/5 px-4 py-5">
                  <ArcadeMascot interactive />
                  <div role="status">
                    <p className="font-display text-xl font-bold">Waiting for players</p>
                    <p className="mt-1 text-sm text-slate-300">Share the PIN or ask players to scan the QR code.</p>
                  </div>
                </div>
              ) : (
                <div className="qb-lobby-bubbles">
                  {state.players.map((p, index) => (
                    <div
                      key={p.playerId}
                      className="qb-lobby-bubble"
                      style={{ '--bubble-delay': `-${(index % 7) * 0.62}s` }}
                    >
                      <div className="flex flex-col items-center gap-1 min-w-0 w-full">
                        <PlayerBadge nickname={p.nickname} avatar={p.avatar} />
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            p.connected ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                        <span className="qb-lobby-name" title={p.nickname}>{p.nickname}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRenameTarget(p);
                            setRenameValue(p.nickname);
                          }}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                          title="Rename player"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => runCommand('host:kick', { playerId: p.playerId }, false)}
                          className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-500/20"
                          title="Kick player"
                        >
                          <UserX className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <LiveEffects variant="join" />
            </Card>
          </div>
        ) : state.phase === 'QUESTION' && state.question ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="rounded-full bg-white/10 px-4 py-1.5 font-display text-sm font-bold text-violet-200">
                Question {state.question.index + 1} / {state.question.total} ·{' '}
                {state.question.type}
              </span>

              <div className="flex items-center gap-5">
                <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-2.5 text-center">
                  <p className="text-[11px] uppercase tracking-wider text-slate-300">Answered</p>
                  <p className="font-display text-2xl font-extrabold text-white">
                    {state.answerCount.answered} / {state.answerCount.total}
                  </p>
                </div>
                <TimerRing
                  timeLimitSec={state.question.timeLimitSec}
                  remainingMs={remainingMs}
                  size={104}
                />
              </div>
            </div>

            {state.paused && (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/20 px-4 py-3 text-center text-sm font-bold text-amber-200">
                Game Paused — Timer Frozen
              </div>
            )}

            <Card className="arena-question-card live-stage live-question p-8 text-center space-y-5">
              <h1 className="font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
                {state.question.text}
              </h1>
              {state.question.imageUrl && (
                <img
                  src={state.question.imageUrl}
                  alt="Question media"
                  className="mx-auto max-h-72 rounded-2xl object-contain bg-black/30"
                />
              )}
              <LiveEffects variant="question" />
            </Card>

            {state.question.type === 'TYPE_ANSWER' ? (
              <div className="arena-glass rounded-2xl p-6 text-center text-lg font-semibold text-violet-200">
                Players are typing their short answers on their phones...
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {(state.question.options || []).map((opt, idx) => {
                  const theme = getAnswerTheme(idx);
                  return (
                    <div
                      key={opt.id}
                      style={{ backgroundColor: theme.color, color: theme.ink }}
                      className="flex items-center gap-4 rounded-2xl px-6 py-5 text-white shadow-xl"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-black/20 text-3xl">
                        {theme.shape}
                      </span>
                      <span className="font-display text-2xl font-bold">{opt.text}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : state.phase === 'REVEAL' ? (
          <div className="space-y-6">
            <Card className="live-stage live-reveal p-6 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-violet-300">
                Round Reveal
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                {state.question?.text}
              </h2>
              <LiveEffects variant="partial" />
            </Card>
            <RevealChart question={state.question} reveal={state.reveal} />
            <RoundResponses round={state.roundResponses} />
          </div>
        ) : state.phase === 'LEADERBOARD' ? (
          <div className="mx-auto w-full max-w-3xl space-y-6">
            <Leaderboard players={state.top} />
            <RoundResponses round={state.roundResponses} />
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-6">
            <Podium topPlayers={state.top} celebrate={state.phase === 'PODIUM'} />
            <div className="flex flex-wrap items-center justify-center gap-4">
              {state.phase === 'ENDED' ? (
                <Link to={`/host/reports/${gameId}`} className="arena-btn-primary inline-flex items-center gap-2 px-5 py-3 font-bold">
                  <BarChart3 className="h-5 w-5" aria-hidden="true" /> View Game Report
                </Link>
              ) : (
                <Button size="lg" loading={savingReport} onClick={finishAndOpenReport}>
                  {savingReport ? 'Saving report…' : 'Save Results & Open Report'}
                </Button>
              )}
              {state.phase === 'ENDED' && (
                <Link to="/host/quizzes" className="paper-link-button inline-flex items-center px-5 py-3 font-semibold">
                  Back to My Quizzes
                </Link>
              )}
            </div>
          </div>
        )}
        </ArenaScene>
      </main>

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Player"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <input
            type="text"
            maxLength={15}
            autoFocus
            value={renameValue}
            onChange={e => setRenameValue(e.target.value)}
            className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D] px-4 py-2.5 text-sm text-white outline-none focus:border-violet-400"
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Nickname</Button>
          </div>
        </form>
      </Modal>

      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} title="End Live Game?">
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-rose-400/40 bg-rose-500/10 p-3">
            <Square className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <p className="text-sm text-slate-300">
              The PIN will close for everyone. Completed rounds and scores will be saved in the game report.
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirmEnd(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                setConfirmEnd(false);
                await runCommand('host:end');
              }}
            >
              End Game
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
