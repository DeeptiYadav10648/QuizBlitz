import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../hooks/useAuth.js';
import Modal from '../components/common/Modal.jsx';
import { AuthCardShell, AuthPageShell, AuthSwitchLink } from '../components/auth/AuthChrome.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <AuthPageShell title="Back to the host desk." description="Open your quizzes, launch a game, or pick up where you left off.">
        <AuthCardShell title="Log in">
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {errors.form && (
              <div role="alert" className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200">
                {errors.form}
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="email" className="auth-field-label">Email address</label>
              <div
                className={`flex items-center gap-3 rounded-xl border bg-[#181925] px-3.5 py-2.5 transition focus-within:ring-2 ${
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

            <div className="space-y-1">
              <label htmlFor="password" className="auth-field-label">Password</label>
              <div
                className={`flex items-center gap-3 rounded-xl border bg-[#181925] px-3.5 py-2.5 transition focus-within:ring-2 ${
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

            <div className="flex items-center justify-end px-1 text-sm">
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="font-medium text-violet-300 transition hover:text-violet-200"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 arena-btn-primary rounded-xl py-3 text-base font-bold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              Login
            </button>
          </form>

          <AuthSwitchLink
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
