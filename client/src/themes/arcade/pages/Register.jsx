import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../hooks/useAuth.js';
import { AuthCardShell, AuthPageShell, AuthSwitchLink } from '../components/auth/AuthChrome.jsx';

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
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthPageShell title="Take the host mic." description="Create a host account to build quizzes and run your first live game.">
      <AuthCardShell title="Create your account">
        <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
          {errors.form && (
            <div role="alert" className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200">
              {errors.form}
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="name" className="auth-field-label">Full name</label>
            <div
              className={`flex items-center gap-3 rounded-xl border bg-[#181925] px-3.5 py-2 transition focus-within:ring-2 ${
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

          <div className="space-y-1">
            <label htmlFor="email" className="auth-field-label">Email address</label>
            <div
              className={`flex items-center gap-3 rounded-xl border bg-[#181925] px-3.5 py-2 transition focus-within:ring-2 ${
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
            </div>
            {errors.email && <p className="px-3 text-xs text-rose-400">{errors.email}</p>}
          </div>

          <div className="space-y-0.5">
            <label htmlFor="password" className="auth-field-label">Password</label>
            <div
              className={`flex items-center gap-3 rounded-xl border bg-[#181925] px-3.5 py-2 transition focus-within:ring-2 ${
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

          <div className="space-y-1">
            <label htmlFor="confirmPassword" className="auth-field-label">Confirm password</label>
            <div
              className={`flex items-center gap-3 rounded-xl border bg-[#181925] px-3.5 py-2 transition focus-within:ring-2 ${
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

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 inline-flex w-full items-center justify-center gap-2 arena-btn-primary rounded-xl py-3 text-base font-bold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
          >
            {submitting ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Create Account <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <AuthSwitchLink
          promptText="Already have an account?"
          linkTo="/login"
          linkLabel="Login"
        />
      </AuthCardShell>
    </AuthPageShell>
  );
}
