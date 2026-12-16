import { ThemePicker } from '../themes/ThemePicker.jsx';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  Lock,
  QrCode,
  Share2,
  Trophy,
  Users,
  Wand2,
  Zap
} from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import Modal from '../components/common/Modal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { PLAYER_SESSION_KEY } from '../services/api.js';
import avatarRohan from '../assets/avatar-rohan.png';
import avatarAarav from '../assets/avatar-aarav.png';
import avatarVihaan from '../assets/avatar-vihaan.png';
import trophy3d from '../assets/trophy-3d.png';

const PREVIEW_OPTIONS = [
  {
    text: 'Mars',
    shape: '▲',
    bg: 'linear-gradient(180deg, #F4304F 0%, #D41335 100%)',
    shadow: '#7E091E'
  },
  {
    text: 'Jupiter',
    shape: '●',
    bg: 'linear-gradient(180deg, #217BF0 0%, #1055B8 100%)',
    shadow: '#093475'
  },
  {
    text: 'Venus',
    shape: '♦',
    bg: 'linear-gradient(180deg, #F6AC14 0%, #D68500 100%)',
    shadow: '#855100'
  },
  {
    text: 'Saturn',
    shape: '■',
    bg: 'linear-gradient(180deg, #1DA648 0%, #127831 100%)',
    shadow: '#0A4B1D'
  }
];

const HOW_IT_WORKS = [
  {
    title: 'Create',
    description: 'Build engaging quizzes in minutes.',
    icon: Wand2,
    iconBg: 'from-[#A855F7] via-[#8B5CF6] to-[#6D28D9]',
    iconShadow: 'shadow-[0_6px_22px_rgba(147,51,234,0.65)]'
  },
  {
    title: 'Share',
    description: 'Send a 6-digit PIN or QR code.',
    icon: Share2,
    iconBg: 'from-[#3B82F6] via-[#2563EB] to-[#1D4ED8]',
    iconShadow: 'shadow-[0_6px_22px_rgba(37,99,235,0.65)]'
  },
  {
    title: 'Compete',
    description: 'Enjoy real-time multiplayer action.',
    icon: Trophy,
    iconBg: 'from-[#22C55E] via-[#16A34A] to-[#15803D]',
    iconShadow: 'shadow-[0_6px_22px_rgba(34,197,94,0.58)]'
  }
];

function LightningMark({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="boltGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="45%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <path
        d="M20.5 3L7 20.5h9.5L14 33l15-18.5h-9.5L20.5 3z"
        fill="url(#boltGrad)"
        stroke="#F3E8FF"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Landing() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [infoModal, setInfoModal] = useState(null);
  const [exploreOpen, setExploreOpen] = useState(false);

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
    <div
      className="relative min-h-screen flex flex-col justify-between overflow-hidden text-white"
      style={{
        background:
          'radial-gradient(ellipse 56% 52% at 72% 38%, rgba(37, 99, 235, 0.36), transparent 64%), radial-gradient(ellipse 46% 42% at 90% 58%, rgba(139, 92, 246, 0.34), transparent 58%), radial-gradient(ellipse 50% 45% at 16% 24%, rgba(124, 58, 237, 0.25), transparent 58%), linear-gradient(155deg, #06051A 0%, #0C092C 48%, #160B42 100%)'
      }}
    >
      {/* Ambient glowing purple wave ribbon behind "How it works" & trophy */}
      <svg
        viewBox="0 0 1440 340"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-10 left-0 w-full h-72 opacity-85"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="waveFillPrimary" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1E1B4B" stopOpacity="0.3" />
            <stop offset="45%" stopColor="#5B21B6" stopOpacity="0.58" />
            <stop offset="82%" stopColor="#7C3AED" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.4" />
          </linearGradient>
          <linearGradient id="waveStrokeGlow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#A855F7" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <path
          d="M0,210 C270,270 570,125 910,175 C1175,212 1335,115 1440,52 L1440,340 L0,340 Z"
          fill="url(#waveFillPrimary)"
        />
        <path
          d="M0,226 C340,152 690,256 1050,180 C1245,140 1355,115 1440,76"
          fill="none"
          stroke="url(#waveStrokeGlow)"
          strokeWidth="3.2"
        />
      </svg>

      {/* Header */}
      {isAuthenticated ? (
        <Navbar />
      ) : (
        <header className="relative z-40">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-8">
            <div className="flex items-center gap-8 lg:gap-12">
              <Link to="/" className="inline-flex items-center gap-2 group">
                <LightningMark className="h-8 w-8 drop-shadow-[0_0_16px_rgba(168,85,247,0.85)] transition-transform group-hover:scale-105" />
                <span className="font-display text-2xl font-extrabold tracking-tight text-white">
                  Quiz<span className="text-[#A855F7]">Blitz</span>
                </span>
              </Link>

              <nav className="hidden items-center gap-7 md:flex">
                <a
                  href="#how-it-works"
                  className="text-sm font-medium text-slate-200 transition hover:text-white"
                >
                  How it works
                </a>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setExploreOpen(prev => !prev)}
                    className="inline-flex items-center gap-1 text-sm font-medium text-slate-200 transition hover:text-white"
                  >
                    Explore <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                  </button>
                  {exploreOpen && (
                    <div
                      className="absolute left-0 mt-2 w-56 rounded-2xl border border-violet-400/30 bg-[#160F3B]/95 p-2 shadow-2xl backdrop-blur-xl"
                      onMouseLeave={() => setExploreOpen(false)}
                    >
                      <Link
                        to="/login"
                        onClick={() => setExploreOpen(false)}
                        className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                      >
                        Host Studio &amp; AI Builder
                      </Link>
                      <Link
                        to="/library"
                        onClick={() => setExploreOpen(false)}
                        className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                      >
                        Public Quiz Library
                      </Link>
                      <a
                        href="#join-card"
                        onClick={() => setExploreOpen(false)}
                        className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                      >
                        Join with Game PIN
                      </a>
                    </div>
                  )}
                </div>
              </nav>
            </div>

            <div className="flex items-center gap-3">
              <ThemePicker />
              <Link
                to="/login"
                className="rounded-xl border border-violet-300/30 bg-[#16103C]/85 px-4 py-2 text-sm font-semibold text-white transition hover:border-violet-300/55 hover:bg-white/10 sm:px-5"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_22px_rgba(124,58,237,0.55)] transition hover:brightness-110 sm:px-5"
              >
                Create account
              </Link>
            </div>
          </div>
        </header>
      )}

      <main className="relative z-10 flex-1 flex flex-col justify-center">
        {/* Hero */}
        <section className="mx-auto grid w-full max-w-7xl items-center gap-6 px-4 pb-5 pt-1 sm:px-8 lg:grid-cols-12 lg:gap-4">
          {/* Left column */}
          <div className="space-y-4 lg:col-span-5">
            {/* Live Quiz Arena Badge with glowing soundwave arcs */}
            <div className="inline-flex items-center gap-2">
              <svg viewBox="0 0 20 26" className="h-5 w-4 text-rose-500/80" aria-hidden="true">
                <path
                  d="M17 3C11.5 7 11.5 19 17 23"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M11 6.5C7.5 9.5 7.5 16.5 11 19.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-[#23103E]/90 px-3.5 py-1 text-[11px] font-bold tracking-[0.16em] text-violet-100 uppercase shadow-[0_0_24px_rgba(168,85,247,0.3)]">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500 shadow-[0_0_8px_#F43F5E]" />
                The Live Quiz Arena
              </div>
              <svg viewBox="0 0 20 26" className="h-5 w-4 text-rose-500/80" aria-hidden="true">
                <path
                  d="M3 3C8.5 7 8.5 19 3 23"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  d="M9 6.5C12.5 9.5 12.5 16.5 9 19.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Hero Headline */}
            <div className="space-y-2">
              <h1 className="font-display text-[2.7rem] font-extrabold leading-[1.02] tracking-tight text-white sm:text-[3.35rem] lg:text-[3.7rem]">
                <span className="relative inline-block">
                  Bring the room
                  <svg
                    viewBox="0 0 42 36"
                    className="pointer-events-none absolute -right-8 -top-2 hidden h-7 w-9 sm:block"
                    aria-hidden="true"
                  >
                    <line
                      x1="6"
                      y1="14"
                      x2="13"
                      y2="3"
                      stroke="#FBBF24"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <line
                      x1="17"
                      y1="19"
                      x2="31"
                      y2="11"
                      stroke="#FBBF24"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <line
                      x1="20"
                      y1="28"
                      x2="34"
                      y2="27"
                      stroke="#FBBF24"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <span className="relative mt-0.5 block w-fit">
                  <span className="bg-gradient-to-r from-[#B06EFF] via-[#9D4EDD] to-[#7C3AED] bg-clip-text text-transparent">
                    to life.
                  </span>
                  <svg
                    viewBox="0 0 220 18"
                    className="-mt-0.5 h-3 w-44 sm:w-52 drop-shadow-[0_0_12px_rgba(168,85,247,0.85)]"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 11 C64 4, 150 3, 212 9"
                      fill="none"
                      stroke="url(#lifeBrush)"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <defs>
                      <linearGradient id="lifeBrush" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#9333EA" />
                        <stop offset="100%" stopColor="#D8B4FE" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
              </h1>
              <p className="text-sm text-slate-300 sm:text-base">
                Create a quiz. Share a PIN. Let the battle begin.
              </p>
            </div>

            {/* Join a game glass card */}
            <div
              id="join-card"
              className="max-w-[31rem] rounded-[1.35rem] border border-[#7C5CFA]/45 p-4 sm:p-5 backdrop-blur-xl shadow-[0_20px_50px_rgba(6,4,22,0.78),0_0_38px_rgba(124,58,237,0.24)]"
              style={{
                background:
                  'linear-gradient(145deg, rgba(44, 24, 96, 0.76), rgba(20, 13, 52, 0.9))'
              }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-[17px] font-bold text-white">
                  <Users className="h-5 w-5 text-white" />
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

              <form onSubmit={handleJoinSubmit} className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg bg-[#6D28D9] text-white shadow-sm">
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={7}
                    aria-invalid={Boolean(pinError)}
                    aria-describedby={pinError ? 'pin-error' : undefined}
                    aria-label="6-digit Game PIN"
                    placeholder="000 000"
                    value={formattedPin}
                    onChange={e => {
                      setPinInput(e.target.value);
                      if (pinError) setPinError('');
                    }}
                    className="h-[52px] w-full rounded-xl bg-[#EAE8F6] pl-12 pr-4 font-display text-2xl font-extrabold tracking-[0.18em] text-slate-900 placeholder-[#8E8AA8] outline-none ring-2 ring-transparent transition focus:bg-white focus:ring-violet-400"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#7C3AED] to-[#6366F1] px-6 text-[15px] font-bold text-white shadow-[0_8px_28px_rgba(124,58,237,0.58)] transition hover:brightness-110 active:scale-[0.98]"
                >
                  Join Game <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {pinError && (
                <p id="pin-error" role="alert" className="mt-2 text-xs font-semibold text-rose-300">
                  {pinError}
                </p>
              )}

              <p className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-300">
                <QrCode className="h-4 w-4 text-slate-300/80" />
                Scan QR code to join instantly
              </p>
            </div>
          </div>

          {/* Right column: Wide Sloped 3D Screen + Illuminated Stage + Trophy */}
          <div className="relative lg:col-span-7" aria-hidden="true">
            {/* Volumetric ambient glow behind right frame */}
            <div className="pointer-events-none absolute -inset-6 rounded-full bg-blue-500/25 blur-3xl" />

            {/* Floating confetti specks */}
            <span className="pointer-events-none absolute -top-4 left-32 h-2.5 w-3.5 -rotate-12 rounded-[2px] bg-amber-400 opacity-90" />
            <span className="pointer-events-none absolute -top-5 right-36 h-3 w-4 rotate-12 rounded-[2px] bg-sky-400 opacity-95 shadow-[0_0_12px_#38BDF8]" />
            <span className="pointer-events-none absolute top-14 -left-1 h-2.5 w-3.5 -rotate-12 rounded-[2px] bg-amber-400 opacity-90" />
            <span className="pointer-events-none absolute top-16 right-4 h-2.5 w-2.5 rotate-45 rounded-[2px] bg-amber-300 opacity-95" />
            <span className="pointer-events-none absolute bottom-10 -left-2 h-3 w-3 rotate-12 rounded-[2px] bg-fuchsia-400 opacity-85" />
            <span className="pointer-events-none absolute bottom-24 left-8 h-2 w-2 rounded-full bg-sky-300 opacity-80" />

            {/* Reserve right space for 3D trophy so Dhruv 8,120 & Saturn are 100% clear */}
            <div className="relative pr-0 sm:pr-24 lg:pr-28">
              {/* Sloped Wide Projector Tablet: right edge taller & closer to viewer */}
              <div
                className="relative overflow-hidden rounded-[1.5rem] border-2 border-[#38BDF8]/85 px-4 py-3.5 sm:px-6 sm:py-4 shadow-[0_28px_70px_rgba(4,2,20,0.88),0_0_44px_rgba(56,189,248,0.38),inset_0_18px_42px_rgba(59,130,246,0.34)] lg:[transform:perspective(780px)_rotateY(-16deg)_rotateX(1.5deg)]"
                style={{
                  background:
                    'radial-gradient(ellipse 85% 68% at 50% 42%, rgba(37, 99, 235, 0.44), rgba(10, 14, 54, 0.97) 76%)'
                }}
              >
                {/* Bright radial spotlight fan behind 1st place & stage */}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 42%, rgba(254, 240, 138, 0.22) 0%, rgba(147, 197, 253, 0.24) 26%, rgba(59, 130, 246, 0.14) 48%, transparent 72%)'
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0 opacity-60"
                  style={{
                    background:
                      'conic-gradient(from 190deg at 50% 48%, transparent 0deg, rgba(191,219,254,0.48) 10deg, transparent 22deg, transparent 42deg, rgba(254,240,138,0.34) 56deg, transparent 70deg, transparent 92deg, rgba(147,197,253,0.35) 106deg, transparent 122deg, transparent 360deg)'
                  }}
                />
                {/* Top glowing cyan rim flare */}
                <div className="pointer-events-none absolute inset-x-6 top-0 h-[2.5px] bg-gradient-to-r from-transparent via-sky-200 to-transparent opacity-95" />

                {/* Top row: Live pill | Question | 18s timer */}
                <div className="relative z-10 mb-2 flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    <span className="h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_6px_#F43F5E]" /> Live
                  </span>

                  <p className="flex-1 px-2 text-center font-display text-xs font-bold leading-tight text-white sm:text-[15px]">
                    Which planet is known
                    <br />
                    as the Red Planet?
                  </p>

                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center sm:h-[52px] sm:w-[52px]">
                    <svg
                      viewBox="0 0 52 52"
                      className="h-full w-full rotate-[135deg] drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                    >
                      <circle
                        cx="26"
                        cy="26"
                        r="21"
                        fill="#0C0A29"
                        stroke="rgba(124, 58, 237, 0.35)"
                        strokeWidth="3.5"
                      />
                      <circle
                        cx="26"
                        cy="26"
                        r="21"
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="3.5"
                        strokeDasharray="132"
                        strokeDashoffset="38"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute font-display text-xs font-extrabold text-white">
                      18s
                    </span>
                  </div>
                </div>

                {/* 3-Podium Stage: Solid 3D Pedestals Matching Reference */}
                <div className="relative z-10 mb-3 grid grid-cols-3 items-end gap-2 px-2 pt-1 sm:gap-2.5 sm:px-3">
                  {/* Dark stage floor behind podiums */}
                  <div
                    className="pointer-events-none absolute -inset-x-6 -bottom-2 h-14"
                    style={{
                      background:
                        'radial-gradient(ellipse 85% 90% at 50% 100%, rgba(5, 8, 34, 0.92) 42%, rgba(30, 64, 175, 0.16) 76%, transparent 100%)'
                    }}
                  />

                  {/* 2nd: Darshit */}
                  <div className="relative z-10 flex flex-col items-center">
                    <span className="mb-0.5 text-[11px] font-bold text-slate-200">2nd</span>
                    <div className="relative flex h-[60px] w-full items-end justify-center overflow-hidden sm:h-[68px]">
                      <div className="pointer-events-none absolute top-0 h-20 w-20 rounded-full bg-sky-400/35 blur-lg" />
                      <div
                        className="absolute bottom-0 h-14 w-[70px] rounded-t-full sm:h-[60px] sm:w-[76px]"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 35%, #60A5FA 0%, #2563EB 65%, #1D4ED8 100%)',
                          boxShadow: '0 0 24px rgba(59, 130, 246, 0.7)'
                        }}
                      />
                      <img
                        src={avatarRohan}
                        alt=""
                        className="relative z-10 h-[66px] w-auto translate-y-1.5 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] sm:h-[74px]"
                      />
                    </div>
                    {/* Solid 3D Blue Pedestal */}
                    <div
                      className="relative z-20 w-full overflow-hidden rounded-xl border border-[#60A5FA]/70 px-2 pb-2 pt-2 text-center"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(37, 99, 235, 0.95) 0%, rgba(23, 52, 138, 0.98) 55%, rgba(12, 27, 82, 0.98) 100%)',
                        boxShadow:
                          'inset 0 4px 0 #60A5FA, 0 8px 20px rgba(0, 0, 0, 0.55)'
                      }}
                    >
                      <p className="truncate text-[11px] font-bold italic text-sky-100 sm:text-xs">
                        Darshit
                      </p>
                      <p className="mt-0.5 font-display text-sm font-extrabold text-white sm:text-[15px]">
                        8,420
                      </p>
                    </div>
                  </div>

                  {/* 1st: Deepti */}
                  <div className="relative z-10 flex flex-col items-center">
                    <span className="text-[11px] font-extrabold text-amber-300">1st</span>
                    <svg
                      viewBox="0 0 28 18"
                      className="my-0.5 h-3.5 w-5 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 15L1 4l7 5 6-8 6 8 7-5-2 11H3z"
                        fill="#FBBF24"
                        stroke="#FEF08A"
                        strokeWidth="1.2"
                      />
                    </svg>
                    <div className="relative flex h-[70px] w-full items-end justify-center overflow-hidden sm:h-[80px]">
                      <div className="pointer-events-none absolute -top-2 h-24 w-28 rounded-full bg-amber-300/45 blur-xl" />
                      <div
                        className="absolute bottom-0 h-16 w-[80px] rounded-t-full sm:h-[72px] sm:w-[88px]"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 35%, #FEF08A 0%, #FBBF24 45%, #D97706 100%)',
                          boxShadow: '0 0 32px rgba(251, 191, 36, 0.85)'
                        }}
                      />
                      <img
                        src={avatarAarav}
                        alt=""
                        className="relative z-10 h-[76px] w-auto translate-y-2 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] sm:h-[86px]"
                      />
                    </div>
                    {/* Solid 3D Gold Pedestal */}
                    <div
                      className="relative z-20 w-full overflow-hidden rounded-xl border border-[#FDE047]/85 px-2 pb-2.5 pt-2.5 text-center"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(217, 119, 6, 0.96) 0%, rgba(146, 64, 14, 0.98) 52%, rgba(78, 30, 5, 0.99) 100%)',
                        boxShadow:
                          'inset 0 4.5px 0 #FEF08A, 0 10px 28px rgba(245, 158, 11, 0.45)'
                      }}
                    >
                      <p className="truncate text-xs font-extrabold italic text-amber-50 sm:text-sm">
                        Deepti
                      </p>
                      <p className="mt-0.5 font-display text-base font-extrabold text-white sm:text-[18px]">
                        9,850
                      </p>
                    </div>
                  </div>

                  {/* 3rd: Dhruv */}
                  <div className="relative z-10 flex flex-col items-center">
                    <span className="mb-0.5 text-[11px] font-bold text-slate-200">3rd</span>
                    <div className="relative flex h-[60px] w-full items-end justify-center overflow-hidden sm:h-[68px]">
                      <div className="pointer-events-none absolute top-0 h-20 w-20 rounded-full bg-emerald-400/35 blur-lg" />
                      <div
                        className="absolute bottom-0 h-14 w-[70px] rounded-t-full sm:h-[60px] sm:w-[76px]"
                        style={{
                          background:
                            'radial-gradient(circle at 50% 35%, #4ADE80 0%, #16A34A 65%, #065F46 100%)',
                          boxShadow: '0 0 24px rgba(34, 197, 94, 0.7)'
                        }}
                      />
                      <img
                        src={avatarVihaan}
                        alt=""
                        className="relative z-10 h-[66px] w-auto translate-y-1.5 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] sm:h-[74px]"
                      />
                    </div>
                    {/* Solid 3D Emerald Pedestal */}
                    <div
                      className="relative z-20 w-full overflow-hidden rounded-xl border border-[#4ADE80]/70 px-2 pb-2 pt-2 text-center"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(22, 163, 74, 0.95) 0%, rgba(11, 90, 48, 0.98) 55%, rgba(5, 46, 30, 0.98) 100%)',
                        boxShadow:
                          'inset 0 4px 0 #4ADE80, 0 8px 20px rgba(0, 0, 0, 0.55)'
                      }}
                    >
                      <p className="truncate text-[11px] font-bold italic text-emerald-50 sm:text-xs">
                        Dhruv
                      </p>
                      <p className="mt-0.5 font-display text-sm font-extrabold text-white sm:text-[15px]">
                        8,120
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2x2 Kahoot Answer Tiles */}
                <div className="relative z-10 grid grid-cols-2 gap-2.5 px-2 sm:px-3">
                  {PREVIEW_OPTIONS.map(opt => (
                    <div
                      key={opt.text}
                      style={{
                        background: opt.bg,
                        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.28), 0 4px 0 ${opt.shadow}, 0 8px 18px rgba(0,0,0,0.35)`
                      }}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-bold text-white sm:px-4 sm:py-2 sm:text-[15px]"
                    >
                      <span className="text-base leading-none sm:text-lg">{opt.shape}</span>
                      <span>{opt.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sweeping purple-cyan light ribbon connecting trophy base into screen horizon */}
              <svg
                viewBox="0 0 360 90"
                className="pointer-events-none absolute -bottom-5 right-6 z-20 hidden h-20 w-72 sm:block opacity-85"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="ribbonSwoop" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
                    <stop offset="45%" stopColor="#A855F7" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.95" />
                  </linearGradient>
                </defs>
                <path
                  d="M20 75 Q170 68 330 22"
                  fill="none"
                  stroke="url(#ribbonSwoop)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>

              {/* 3D Gold Trophy positioned cleanly beside Dhruv & Saturn */}
              <div className="pointer-events-none absolute -bottom-6 -right-2 z-30 hidden sm:block">
                <div className="relative">
                  <div className="absolute -inset-2 rounded-full bg-amber-400/25 blur-2xl" />
                  <img
                    src={trophy3d}
                    alt=""
                    className="relative h-48 w-auto select-none object-contain brightness-110 saturate-125 drop-shadow-[0_18px_30px_rgba(0,0,0,0.75)] lg:h-[214px]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works — sits visibly in desktop viewport just like reference */}
        <section id="how-it-works" className="mx-auto w-full max-w-6xl px-4 pb-6 pt-2 sm:px-8">
          <div className="mb-4 flex items-center justify-center gap-4">
            <span className="h-px w-16 bg-gradient-to-r from-transparent to-violet-400/65 sm:w-28" />
            <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
              How it works
            </h2>
            <span className="h-px w-16 bg-gradient-to-l from-transparent to-violet-400/65 sm:w-28" />
          </div>

          <div className="flex flex-col items-stretch gap-3.5 md:flex-row md:items-center">
            {HOW_IT_WORKS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="contents">
                  <div
                    className="flex-1 rounded-2xl border border-violet-400/25 p-4 backdrop-blur-md shadow-[0_14px_34px_rgba(5,3,18,0.62)]"
                    style={{
                      background:
                        'linear-gradient(145deg, rgba(25, 16, 62, 0.86), rgba(14, 9, 40, 0.94))'
                    }}
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${step.iconBg} ${step.iconShadow}`}
                      >
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                      <div className="space-y-0.5">
                        <h3 className="font-display text-base font-bold text-white sm:text-lg">
                          {step.title}
                        </h3>
                        <p className="text-xs text-slate-300">{step.description}</p>
                      </div>
                    </div>
                  </div>
                  {index < HOW_IT_WORKS.length - 1 && (
                    <ArrowRight
                      className="mx-auto hidden h-5 w-5 shrink-0 text-violet-300/75 md:block"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#060416]/90">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-3.5 text-xs text-slate-300 sm:flex-row sm:px-8">
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-white">
              <Zap className="h-4 w-4 fill-violet-400 text-violet-400" />
              Quiz<span className="text-[#A855F7]">Blitz</span>
            </span>
            <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />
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
