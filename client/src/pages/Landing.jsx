import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Crown,
  Heart,
  Lock,
  QrCode,
  Share2,
  Trophy,
  Users,
  Wand2
} from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import { PLAYER_SESSION_KEY } from '../services/api.js';
import { ANSWER_THEMES } from '../utils/colors.js';

const PREVIEW_OPTIONS = [
  { text: 'Mars', theme: ANSWER_THEMES[0] },
  { text: 'Jupiter', theme: ANSWER_THEMES[1] },
  { text: 'Venus', theme: ANSWER_THEMES[2] },
  { text: 'Saturn', theme: ANSWER_THEMES[3] }
];

const HOW_IT_WORKS = [
  {
    title: 'Create',
    description: 'Build engaging quizzes manually or with AI in minutes.',
    icon: Wand2,
    iconBg: 'from-violet-500 to-fuchsia-500'
  },
  {
    title: 'Share',
    description: 'Send a 6-digit PIN or QR code to the room.',
    icon: Share2,
    iconBg: 'from-sky-500 to-blue-600'
  },
  {
    title: 'Compete',
    description: 'Enjoy real-time multiplayer action with live podiums.',
    icon: Trophy,
    iconBg: 'from-emerald-500 to-green-600'
  }
];

export default function Landing() {
  const navigate = useNavigate();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [infoModal, setInfoModal] = useState(null);

  const savedSession = (() => {
    try {
      const raw = localStorage.getItem(PLAYER_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const cleanDigits = pinInput.replace(/\D/g, '').slice(0, 6);
  const formattedPin =
    cleanDigits.length > 3 ? `${cleanDigits.slice(0, 3)} ${cleanDigits.slice(3)}` : cleanDigits;

  const handleJoinSubmit = e => {
    e.preventDefault();
    if (cleanDigits.length !== 6) {
      setPinError('Enter the 6-digit game PIN shown on the host screen.');
      return;
    }
    setPinError('');
    navigate(`/join/${cleanDigits}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:pt-16">
          {/* Left column */}
          <div className="space-y-7 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-[#1B1248]/80 px-4 py-1.5 text-xs font-bold tracking-[0.14em] text-violet-200 uppercase shadow-glow">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
              The Live Quiz Arena
            </div>

            <div className="space-y-4">
              <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-6xl">
                Bring the room{' '}
                <span className="block bg-gradient-to-r from-violet-300 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
                  to life.
                </span>
              </h1>
              <p className="max-w-lg text-base text-slate-300 sm:text-lg">
                Create a quiz. Share a PIN. Let the battle begin. Server-timed questions, streak
                bonuses, and instant podiums for up to 300 players.
              </p>
            </div>

            {/* Join a game card */}
            <div
              id="join-card"
              className="arena-glass max-w-xl rounded-3xl p-5 sm:p-6 shadow-glow"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-base font-bold text-white">
                  <Users className="h-5 w-5 text-violet-300" />
                  Join a game
                </div>
                {savedSession?.playerToken && savedSession?.pin && (
                  <Link
                    to="/play"
                    className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
                  >
                    Rejoin #{savedSession.pin} ({savedSession.nickname})
                  </Link>
                )}
              </div>

              <form onSubmit={handleJoinSubmit} className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    aria-label="6-digit Game PIN"
                    placeholder="000 000"
                    value={formattedPin}
                    onChange={e => {
                      setPinInput(e.target.value);
                      if (pinError) setPinError('');
                    }}
                    className="h-14 w-full rounded-2xl bg-white/95 pl-12 pr-4 font-display text-2xl font-bold tracking-[0.2em] text-slate-900 placeholder-slate-400 outline-none ring-2 ring-transparent transition focus:ring-violet-400"
                  />
                </div>
                <Button type="submit" size="lg" className="h-14 rounded-2xl px-7 text-base shrink-0">
                  Join Game <ArrowRight className="h-5 w-5" />
                </Button>
              </form>

              {pinError && <p className="mt-2.5 text-xs font-semibold text-rose-400">{pinError}</p>}

              <p className="mt-3.5 flex items-center justify-center gap-2 text-xs text-slate-300 sm:justify-start">
                <QrCode className="h-4 w-4 text-violet-300" />
                Scan QR code on the projector screen to join instantly
              </p>
            </div>
          </div>

          {/* Right column: Live Arena preview */}
          <div className="relative lg:col-span-6">
            <div className="pointer-events-none absolute -inset-4 rounded-full bg-violet-600/20 blur-3xl" />

            <div className="arena-glass relative rounded-3xl p-5 sm:p-6 transition duration-300 lg:rotate-[1.2deg]">
              {/* Top preview bar */}
              <div className="mb-5 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/30 px-3 py-1 text-xs font-semibold text-rose-200">
                  <span className="h-2 w-2 rounded-full bg-rose-400" /> Live
                </span>
                <p className="text-center font-display text-sm font-bold text-white sm:text-base">
                  Which planet is known as the Red Planet?
                </p>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-amber-400 bg-[#120A3A] font-display text-sm font-bold text-white">
                  18s
                </div>
              </div>

              {/* Mini podium preview */}
              <div className="mb-5 grid grid-cols-3 items-end gap-3 px-2 pt-3">
                <div className="rounded-2xl border border-sky-400/30 bg-sky-500/15 p-3 text-center">
                  <p className="text-xs font-bold text-sky-300">2nd</p>
                  <p className="mt-1 truncate text-sm font-bold text-white">Rohan</p>
                  <p className="text-xs font-semibold text-sky-200">8,420</p>
                </div>
                <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-b from-amber-400/25 to-amber-600/15 p-3.5 text-center shadow-lg">
                  <Crown className="mx-auto mb-1 h-4 w-4 text-amber-300" />
                  <p className="text-xs font-bold text-amber-300">1st</p>
                  <p className="mt-0.5 truncate text-base font-extrabold text-white">Aarav</p>
                  <p className="text-xs font-bold text-amber-200">9,850</p>
                </div>
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/15 p-3 text-center">
                  <p className="text-xs font-bold text-emerald-300">3rd</p>
                  <p className="mt-1 truncate text-sm font-bold text-white">Vihaan</p>
                  <p className="text-xs font-semibold text-emerald-200">8,120</p>
                </div>
              </div>

              {/* Shape + Color tiles */}
              <div className="grid grid-cols-2 gap-3">
                {PREVIEW_OPTIONS.map(opt => (
                  <div
                    key={opt.text}
                    style={{ backgroundColor: opt.theme.color }}
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-md sm:text-base"
                  >
                    <span className="text-xl leading-none">{opt.theme.shape}</span>
                    <span>{opt.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h2 className="mb-8 text-center font-display text-2xl font-bold text-white sm:text-3xl">
            How it works
          </h2>
          <div className="grid gap-5 md:grid-cols-3">
            {HOW_IT_WORKS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="arena-glass relative rounded-2xl p-6">
                  <div className="flex items-start gap-4">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${step.iconBg} shadow-lg`}
                    >
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                        Step {index + 1}
                      </p>
                      <h3 className="font-display text-lg font-bold text-white">{step.title}</h3>
                      <p className="text-sm text-slate-300">{step.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#070419]/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:px-6">
          <div className="flex flex-wrap items-center gap-5">
            <span className="font-display text-sm font-bold text-white">QuizBlitz</span>
            {['Privacy', 'Terms', 'Help', 'Contact'].map(item => (
              <button
                key={item}
                type="button"
                onClick={() => setInfoModal(item)}
                className="transition hover:text-white"
              >
                {item}
              </button>
            ))}
          </div>
          <p className="inline-flex items-center gap-1.5 text-slate-300">
            Play. Learn. Compete. <Heart className="h-3.5 w-3.5 fill-violet-400 text-violet-400" />
          </p>
        </div>
      </footer>

      <Modal open={Boolean(infoModal)} onClose={() => setInfoModal(null)} title={infoModal || ''}>
        <p className="text-sm leading-relaxed text-slate-300">
          {infoModal === 'Help'
            ? 'Hosts sign in to create quizzes or generate drafts with AI, then launch a 6-digit PIN. Players enter the PIN on this page—no signup required.'
            : infoModal === 'Privacy'
              ? 'Players join anonymously with a game-scoped token stored only in your browser. Correct answers stay hidden on the server until each round reveals.'
              : infoModal === 'Terms'
                ? 'QuizBlitz is built for live classroom and event engagement. Hosts control lobby locking, nickname moderation, and game pacing.'
                : 'Built for the W3Grads Full Stack Examination (PS04 — Live Quiz Arena). Reach out to your host or team lead for live session support.'}
        </p>
      </Modal>
    </div>
  );
}
