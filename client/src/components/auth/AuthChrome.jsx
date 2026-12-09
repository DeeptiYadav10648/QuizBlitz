import { useId } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart2, BookOpen, Home, ShieldCheck, UserPlus, Zap } from 'lucide-react';

export function BoltLogo({ className = 'h-7 w-7' }) {
  const gradId = `bolt-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E9D5FF" />
          <stop offset="48%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <path
        d="M20.5 3L7 20.5h9.5L14 33l15-18.5h-9.5L20.5 3z"
        fill={`url(#${gradId})`}
        stroke="#F3E8FF"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeroSpark({ className = 'pointer-events-none absolute -right-9 -top-3 hidden h-8 w-9 sm:block' }) {
  return (
    <svg viewBox="0 0 42 36" className={className} aria-hidden="true">
      <line x1="6" y1="14" x2="13" y2="3" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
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
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-5.9-2.7-5.9-6s2.6-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.5l3.2 2.3C7.7 7.7 9.7 6.3 12 6.3c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.5z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.7-1.7-5.5-4l-3.2 2.5C4.8 19.3 8.1 21.5 12 21.5z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2 2.9l2.9 2.4c1.7-1.6 2.8-4 2.8-7.6z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-white" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.24c0 4.52 2.87 8.36 6.84 9.71.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.9 1.57 2.35 1.12 2.92.86.09-.66.35-1.12.64-1.38-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.31.1-2.72 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.46.1 2.72.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.6.69.49A10.25 10.25 0 0 0 22 12.24C22 6.58 17.52 2 12 2z" />
    </svg>
  );
}

const AUTH_PAGE_BG = {
  background:
    'radial-gradient(ellipse 58% 54% at 75% 44%, rgba(37, 99, 235, 0.36), transparent 64%), radial-gradient(ellipse 50% 45% at 24% 48%, rgba(124, 58, 237, 0.3), transparent 60%), linear-gradient(155deg, #06051A 0%, #0C082B 48%, #160B42 100%)'
};

const AUTH_CARD_BG = {
  background:
    'radial-gradient(ellipse 65% 42% at 82% 8%, rgba(56, 189, 248, 0.22), transparent 65%), linear-gradient(160deg, rgba(16, 13, 56, 0.94) 0%, rgba(11, 8, 38, 0.97) 58%, rgba(24, 11, 58, 0.95) 100%)'
};

export function AuthPageShell({ showDotMatrix = false, showLoginHeaderButton = false, footerRightItem, children }) {
  const waveId = `wave-${useId().replace(/:/g, '')}`;

  return (
    <div
      className="relative min-h-screen flex flex-col justify-between overflow-hidden text-white"
      style={AUTH_PAGE_BG}
    >
      {showDotMatrix && (
        <div
          className="pointer-events-none absolute left-0 top-14 h-44 w-44 opacity-25"
          style={{
            backgroundImage: 'radial-gradient(rgba(168, 85, 247, 0.7) 1.5px, transparent 1.5px)',
            backgroundSize: '14px 14px',
            maskImage: 'radial-gradient(circle at top left, black 25%, transparent 75%)'
          }}
          aria-hidden="true"
        />
      )}

      <svg
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 w-full h-36 opacity-85"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={waveId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1E1B4B" stopOpacity="0.3" />
            <stop offset="50%" stopColor="#5B21B6" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        <path
          d="M0,105 C320,160 690,65 1040,108 C1240,132 1355,65 1440,35 L1440,200 L0,200 Z"
          fill={`url(#${waveId})`}
        />
        <path
          d="M0,115 C360,70 720,165 1090,110 C1260,82 1365,70 1440,46"
          fill="none"
          stroke="rgba(192,132,252,0.65)"
          strokeWidth="2.5"
        />
      </svg>

      <header className="relative z-40 border-b border-white/10 bg-[#080620]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2 group">
            <BoltLogo className="h-7 w-7 drop-shadow-[0_0_16px_rgba(168,85,247,0.85)] transition-transform group-hover:scale-105" />
            <span className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Quiz<span className="text-[#A855F7]">Blitz</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-medium text-slate-200 md:flex">
            <Link to="/" className="inline-flex items-center gap-2 transition hover:text-white">
              <Home className="h-4 w-4 text-slate-300" /> Home
            </Link>
            <span className="h-4 w-px bg-white/15" />
            <Link to="/library" className="inline-flex items-center gap-2 transition hover:text-white">
              <BookOpen className="h-4 w-4 text-slate-300" /> Library
            </Link>
            <span className="h-4 w-px bg-white/15" />
            <Link to="/host/games" className="inline-flex items-center gap-2 transition hover:text-white">
              <BarChart2 className="h-4 w-4 text-slate-300" /> Leaderboard
            </Link>
          </nav>

          {showLoginHeaderButton ? (
            <div className="flex items-center gap-2.5">
              <Link
                to="/login"
                className="rounded-full border border-violet-300/30 bg-[#16103C]/85 px-4 py-1.5 text-xs font-semibold text-white transition hover:border-violet-300/60 hover:bg-white/10 sm:px-5 sm:text-sm"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#A855F7] via-[#8B5CF6] to-[#6D28D9] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(124,58,237,0.55)] transition hover:brightness-110 sm:px-5 sm:text-sm"
              >
                <UserPlus className="h-3.5 w-3.5" /> Create Account
              </Link>
            </div>
          ) : (
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#A855F7] via-[#8B5CF6] to-[#6D28D9] px-5 py-1.5 text-sm font-semibold text-white shadow-[0_6px_22px_rgba(124,58,237,0.55)] transition hover:brightness-110"
            >
              <UserPlus className="h-4 w-4" /> Create Account
            </Link>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-6 px-4 py-3 sm:px-8 lg:grid-cols-12 lg:gap-8">
        {children}
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-[#060417]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-6 px-4 py-2.5 text-xs font-medium text-slate-200 sm:justify-start sm:gap-8 sm:px-8">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-400" /> Secure &amp; Reliable
          </span>
          <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />
          <span className="inline-flex items-center gap-2">
            <Zap className="h-4 w-4 fill-violet-400 text-violet-400" /> Real-Time Gameplay
          </span>
          <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />
          {footerRightItem}
        </div>
      </footer>
    </div>
  );
}

export function AuthCardShell({
  maxWidthClass = 'max-w-[480px]',
  paddingClass = 'p-5 sm:px-7 sm:py-6',
  headerSpacingClass = 'mb-5 space-y-1',
  title,
  subtitle,
  children
}) {
  return (
    <div className="lg:col-span-6 flex justify-center lg:justify-end">
      <div
        className={`relative w-full ${maxWidthClass} overflow-hidden rounded-[1.75rem] border-[1.5px] border-[#60A5FA]/85 ${paddingClass} backdrop-blur-xl shadow-[0_0_32px_rgba(56,189,248,0.4),0_24px_65px_rgba(4,2,22,0.88),inset_0_0_26px_rgba(59,130,246,0.22)]`}
        style={AUTH_CARD_BG}
      >
        <div className={`text-center ${headerSpacingClass}`}>
          <div className="inline-flex items-center justify-center gap-2">
            <BoltLogo className="h-7 w-7 drop-shadow-[0_0_16px_rgba(168,85,247,0.85)]" />
            <span className="font-display text-2xl font-extrabold text-white">
              Quiz<span className="text-[#A855F7]">Blitz</span>
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-[26px]">{title}</h2>
          <p className="text-xs text-slate-300">{subtitle}</p>
        </div>

        {children}
      </div>
    </div>
  );
}

export function AuthSocialSection({
  onOAuthInfo,
  dividerSpacingClass = 'my-4',
  footerSpacingClass = 'mt-4',
  promptText,
  linkTo,
  linkLabel
}) {
  return (
    <>
      <div className={`${dividerSpacingClass} flex items-center gap-3 text-xs font-semibold text-slate-400`}>
        <span className="h-px flex-1 bg-white/15" />
        OR
        <span className="h-px flex-1 bg-white/15" />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onOAuthInfo('Google')}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-indigo-400/35 bg-[#0D0A2E]/90 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:border-violet-400/60 hover:bg-white/10"
        >
          <GoogleIcon /> Continue with Google
        </button>
        <button
          type="button"
          onClick={() => onOAuthInfo('GitHub')}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-indigo-400/35 bg-[#0D0A2E]/90 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:border-violet-400/60 hover:bg-white/10"
        >
          <GitHubIcon /> Continue with GitHub
        </button>
      </div>

      <p className={`${footerSpacingClass} text-center text-xs text-slate-300`}>
        {promptText}{' '}
        <Link
          to={linkTo}
          className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-violet-200"
        >
          {linkLabel} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </p>
    </>
  );
}
