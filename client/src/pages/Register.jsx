import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Rocket,
  Trophy,
  User,
  UserPlus,
  Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth.js';
import {
  AuthCardShell,
  AuthPageShell,
  AuthSocialSection,
  HeroSpark
} from '../components/auth/AuthChrome.jsx';
import registerHeroImg from '../assets/auth-register-hero.png';

const FEATURES = [
  {
    label: 'Host Live Quizzes',
    icon: Rocket,
    bg: 'from-[#8B5CF6] to-[#5B21B6]'
  },
  {
    label: 'Track Progress',
    icon: Trophy,
    bg: 'from-[#FBBF24] to-[#D97706]'
  },
  {
    label: 'Get Detailed Reports',
    icon: BarChart2,
    bg: 'from-[#6366F1] to-[#4F46E5]'
  }
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (!name.trim() || name.trim().length > 80) {
      next.name = 'Name must be between 1 and 80 characters';
    }
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      next.email = 'Enter a valid email address';
    }
    const byteLen = new TextEncoder().encode(password).length;
    if (!password || password.length < 8) {
      next.password = 'Password must be at least 8 characters';
    } else if (byteLen > 72) {
      next.password = 'Password must be 72 bytes or fewer';
    }
    if (
      !next.password &&
      (!/[A-Z]/.test(password) ||
        !/[a-z]/.test(password) ||
        !/[0-9]/.test(password) ||
        !/[^A-Za-z0-9\s]/.test(password))
    ) {
      next.password = 'Include uppercase, lowercase, a number and a special character';
    }
    if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const user = await register({
        name: name.trim(),
        email: email.trim(),
        password
      });
      toast.success(`Account created! Welcome, ${user.name}.`);
      navigate('/host/quizzes', { replace: true });
    } catch (err) {
      const msg =
        err.code === 'EMAIL_TAKEN'
          ? 'An account with this email already exists.'
          : err.code === 'RATE_LIMITED'
            ? 'Too many signup attempts. Please try again later (limit: 3 per hour).'
            : err.message;
      toast.error(msg);
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuthInfo = provider => {
    toast(
      `${provider} OAuth is not enabled on this server — please register with your email & password.`
    );
  };

  return (
    <AuthPageShell
      showDotMatrix
      showLoginHeaderButton
      footerRightItem={
        <span className="inline-flex items-center gap-2">
          <Users className="h-4 w-4 text-violet-300" /> Join 300+ Players
        </span>
      }
    >
      {/* Left Hero Column */}
      <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
        <div className="relative space-y-1 lg:-rotate-2 lg:origin-left">
          <h1 className="font-display text-[2.6rem] font-extrabold italic leading-[0.98] tracking-tight text-white sm:text-[3.2rem] lg:text-[3.5rem]">
            <span className="relative inline-block">
              Create Your
              <HeroSpark className="pointer-events-none absolute -right-10 -top-2 hidden h-8 w-9 sm:block" />
            </span>
            <span className="-mt-0.5 block pl-0 sm:pl-20 lg:pl-28">
              <span className="inline-block pr-2.5 bg-gradient-to-r from-[#C084FC] via-[#A855F7] to-[#7C3AED] bg-clip-text text-transparent">
                Account
              </span>
            </span>
          </h1>
          <p className="pl-0 pt-0.5 text-sm font-medium italic text-slate-100 sm:pl-12 sm:text-base lg:pl-16">
            Join the Quiz Revolution!
          </p>
          <svg
            viewBox="0 0 210 14"
            className="mx-auto h-2.5 w-48 lg:mx-0 lg:ml-36 drop-shadow-[0_0_12px_rgba(168,85,247,0.85)]"
            aria-hidden="true"
          >
            <path
              d="M4 9 C64 3, 148 3, 204 8"
              fill="none"
              stroke="#9333EA"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* 3 Feature Pills + Large Overlapping 3D Character */}
        <div className="relative mt-2 flex w-full flex-col items-center sm:flex-row sm:items-start">
          <div className="relative z-20 flex flex-col gap-3 shrink-0 pt-2">
            {FEATURES.map(feat => {
              const Icon = feat.icon;
              return (
                <div key={feat.label} className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${feat.bg} shadow-[0_0_18px_rgba(124,58,237,0.55)] ring-1 ring-white/20`}
                  >
                    <Icon className="h-4 w-4 text-white" />
                  </span>
                  <span className="text-sm font-semibold text-white whitespace-nowrap">
                    {feat.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="relative z-10 w-full max-w-[465px] sm:-ml-10 sm:-mt-2">
            <div className="pointer-events-none absolute inset-4 rounded-full bg-violet-600/30 blur-3xl" />
            <img
              src={registerHeroImg}
              alt="QuizBlitz host giving thumbs up at laptop"
              className="relative z-10 w-full h-auto select-none object-contain drop-shadow-[0_18px_36px_rgba(6,4,22,0.85)]"
            />
          </div>
        </div>
      </div>

      {/* Right Column — Bright Cyan-Violet Neon Rim Register Card */}
      <AuthCardShell
        maxWidthClass="max-w-[490px]"
        paddingClass="p-5 sm:px-7 sm:py-5"
        headerSpacingClass="mb-4 space-y-0.5"
        title="Register Now"
        subtitle="Start your learning journey today"
      >
        <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
          {errors.form && (
            <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200">
              {errors.form}
            </div>
          )}

          {/* Full Name */}
          <div className="space-y-1">
            <div
              className={`flex items-center gap-3 rounded-full border bg-[#0A0724]/90 px-3.5 py-2 transition focus-within:ring-2 ${
                errors.name
                  ? 'border-rose-500 focus-within:ring-rose-500/35'
                  : 'border-indigo-400/35 focus-within:border-violet-400 focus-within:ring-violet-500/30'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-slate-200">
                <User className="h-4 w-4" />
              </span>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                aria-label="Full name"
                placeholder="Full Name"
                value={name}
                onChange={e => setName(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-none"
              />
              <span className="hidden shrink-0 text-[11px] text-slate-400 sm:inline">
                1–80 characters
              </span>
            </div>
            {errors.name && <p className="px-3 text-xs text-rose-400">{errors.name}</p>}
          </div>

          {/* Email Address */}
          <div className="space-y-1">
            <div
              className={`flex items-center gap-3 rounded-full border bg-[#0A0724]/90 px-3.5 py-2 transition focus-within:ring-2 ${
                errors.email
                  ? 'border-rose-500 focus-within:ring-rose-500/35'
                  : 'border-indigo-400/35 focus-within:border-violet-400 focus-within:ring-violet-500/30'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/25 text-slate-100">
                <Mail className="h-4 w-4" />
              </span>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                aria-label="Email address"
                placeholder="Email Address"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-none"
              />
              <span className="hidden shrink-0 text-[11px] text-slate-400 sm:inline">
                We&apos;ll never share your email
              </span>
            </div>
            {errors.email && <p className="px-3 text-xs text-rose-400">{errors.email}</p>}
          </div>

          {/* Password */}
          <div className="space-y-0.5">
            <div
              className={`flex items-center gap-3 rounded-full border bg-[#0A0724]/90 px-3.5 py-2 transition focus-within:ring-2 ${
                errors.password
                  ? 'border-rose-500 focus-within:ring-rose-500/35'
                  : 'border-indigo-400/35 focus-within:border-violet-400 focus-within:ring-violet-500/30'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-slate-200">
                <Lock className="h-4 w-4" />
              </span>
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                aria-label="Password"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                className="pr-1 text-slate-400 transition hover:text-white"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 px-3">
              {errors.password ? (
                <p className="text-xs text-rose-400">{errors.password}</p>
              ) : (
                <span />
              )}
              <span className="shrink-0 text-[11px] text-slate-400">
                8+ chars, A-z, 0-9 &amp; symbol
              </span>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="space-y-1">
            <div
              className={`flex items-center gap-3 rounded-full border bg-[#0A0724]/90 px-3.5 py-2 transition focus-within:ring-2 ${
                errors.confirmPassword
                  ? 'border-rose-500 focus-within:ring-rose-500/35'
                  : 'border-indigo-400/35 focus-within:border-violet-400 focus-within:ring-violet-500/30'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-slate-200">
                <Lock className="h-4 w-4" />
              </span>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                aria-label="Confirm password"
                placeholder="Confirm Password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(prev => !prev)}
                className="pr-1 text-slate-400 transition hover:text-white"
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="px-3 text-xs text-rose-400">{errors.confirmPassword}</p>
            )}
          </div>

          {/* Create Account Pill CTA */}
          <button
            type="submit"
            disabled={submitting}
            className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#A855F7] via-[#7C3AED] to-[#6366F1] py-3 text-base font-bold text-white shadow-[0_8px_28px_rgba(124,58,237,0.6)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
          >
            {submitting ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Create Account <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <AuthSocialSection
          onOAuthInfo={handleOAuthInfo}
          dividerSpacingClass="my-3.5"
          footerSpacingClass="mt-3.5"
          promptText="Already have an account?"
          linkTo="/login"
          linkLabel="Login"
        />
      </AuthCardShell>
    </AuthPageShell>
  );
}
