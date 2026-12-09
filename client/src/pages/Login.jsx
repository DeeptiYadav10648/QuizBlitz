import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BarChart2, Eye, EyeOff, Lock, LogIn, Mail, Users, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth.js';
import Modal from '../components/common/Modal.jsx';
import {
  AuthCardShell,
  AuthPageShell,
  AuthSocialSection,
  HeroSpark
} from '../components/auth/AuthChrome.jsx';
import loginHeroImg from '../assets/auth-login-hero.png';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      next.email = 'Enter a valid email address';
    }
    if (!password || password.length < 8) {
      next.password = 'Password must be at least 8 characters';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const user = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${user.name}!`);
      const fallback = user.role === 'ADMIN' ? '/admin' : '/host/quizzes';
      const target = location.state?.from;
      navigate(target && !target.startsWith('/login') ? target : fallback, { replace: true });
    } catch (err) {
      const msg =
        err.code === 'UNAUTHORIZED'
          ? 'Invalid email or password.'
          : err.code === 'RATE_LIMITED'
            ? 'Too many attempts. Please try again later (limit: 5 per 15 minutes).'
            : err.message;
      toast.error(msg);
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuthInfo = provider => {
    toast(
      `${provider} OAuth is not enabled on this server — please sign in with your QuizBlitz email & password.`
    );
  };

  return (
    <>
      <AuthPageShell
        footerRightItem={
          <span className="inline-flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-violet-300" /> Detailed Analytics
          </span>
        }
      >
        {/* Left Hero Column */}
        <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
          <div className="space-y-1">
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.35rem]">
              <span className="inline-block lg:-rotate-1">Welcome</span>{' '}
              <span className="relative inline-block bg-gradient-to-r from-[#C084FC] via-[#A855F7] to-[#7C3AED] bg-clip-text text-transparent">
                Back!
                <HeroSpark className="pointer-events-none absolute -right-9 -top-3 hidden h-8 w-9 sm:block" />
              </span>
            </h1>
            <p className="text-sm text-slate-200 sm:text-base">
              Log in to continue your quiz journey
            </p>
          </div>

          {/* 3D Hero Illustration */}
          <div className="relative my-2 w-full max-w-[475px]">
            <div className="pointer-events-none absolute inset-4 rounded-full bg-violet-600/30 blur-3xl" />
            <img
              src={loginHeroImg}
              alt="QuizBlitz player celebrating at laptop"
              className="relative z-10 w-full h-auto select-none object-contain drop-shadow-[0_18px_36px_rgba(6,4,22,0.85)]"
            />
          </div>

          {/* Left Bottom Highlight Pill */}
          <div
            className="flex w-full max-w-[485px] flex-col items-center justify-between gap-3 rounded-2xl border border-violet-400/35 px-5 py-3 backdrop-blur-md shadow-[0_12px_32px_rgba(6,4,22,0.65)] sm:flex-row"
            style={{
              background:
                'linear-gradient(145deg, rgba(35, 20, 78, 0.78), rgba(16, 10, 46, 0.9))'
            }}
          >
            <div className="flex items-center gap-3 text-left">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-violet-200">
                <Users className="h-4 w-4" />
              </span>
              <span className="text-xs font-medium leading-snug text-slate-200">
                Join millions of learners in exciting live quizzes!
              </span>
            </div>
            <span className="hidden h-6 w-px bg-white/15 sm:block" />
            <div className="flex shrink-0 items-center gap-2 text-xs font-bold text-white">
              <Zap className="h-4 w-4 fill-amber-400 text-amber-400" />
              Learn. Play. Compete.
            </div>
          </div>
        </div>

        {/* Right Column — Neon Cyan-Violet Login Card */}
        <AuthCardShell
          maxWidthClass="max-w-[480px]"
          paddingClass="p-5 sm:px-7 sm:py-6"
          headerSpacingClass="mb-5 space-y-1"
          title="Login to Your Account"
          subtitle="Enter your credentials to access your dashboard"
        >
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {errors.form && (
              <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200">
                {errors.form}
              </div>
            )}

            {/* Email pill input */}
            <div className="space-y-1">
              <div
                className={`flex items-center gap-3 rounded-full border bg-[#0A0724]/90 px-3.5 py-2.5 transition focus-within:ring-2 ${
                  errors.email
                    ? 'border-rose-500 focus-within:ring-rose-500/35'
                    : 'border-indigo-400/35 focus-within:border-violet-400 focus-within:ring-violet-500/30'
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-slate-200">
                  <Mail className="h-4 w-4" />
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  aria-label="Email address"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
                />
              </div>
              {errors.email && <p className="px-3 text-xs text-rose-400">{errors.email}</p>}
            </div>

            {/* Password pill input */}
            <div className="space-y-1">
              <div
                className={`flex items-center gap-3 rounded-full border bg-[#0A0724]/90 px-3.5 py-2.5 transition focus-within:ring-2 ${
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
                  autoComplete="current-password"
                  aria-label="Password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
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
              {errors.password && <p className="px-3 text-xs text-rose-400">{errors.password}</p>}
            </div>

            {/* Remember me & Forgot password */}
            <div className="flex items-center justify-between px-1 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-slate-200 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-violet-400/40 bg-[#1B1348] accent-violet-500"
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="font-medium text-violet-300 transition hover:text-violet-200"
              >
                Forgot password?
              </button>
            </div>

            {/* Login Submit Pill CTA */}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#A855F7] via-[#7C3AED] to-[#6366F1] py-3 text-base font-bold text-white shadow-[0_8px_28px_rgba(124,58,237,0.6)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              Login
            </button>
          </form>

          <AuthSocialSection
            onOAuthInfo={handleOAuthInfo}
            dividerSpacingClass="my-4"
            footerSpacingClass="mt-4"
            promptText="Don't have an account?"
            linkTo="/register"
            linkLabel="Create Account"
          />
        </AuthCardShell>
      </AuthPageShell>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Password Help">
        <p className="text-sm leading-relaxed text-slate-300">
          Self-service password reset emails are not configured in this local environment. Create a
          new Host account on the{' '}
          <Link to="/register" className="font-semibold text-violet-300 underline">
            Create Account
          </Link>{' '}
          page or ask your administrator to check your account status.
        </p>
      </Modal>
    </>
  );
}
