import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth.js';
import Navbar from '../components/common/Navbar.jsx';
import Card from '../components/common/Card.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
              <Sparkles className="h-3.5 w-3.5" /> Host & Admin Portal
            </span>
            <h1 className="font-display text-3xl font-bold text-white">Welcome back</h1>
            <p className="text-sm text-slate-300">
              Sign in to build quizzes, launch live games, and review reports.
            </p>
          </div>

          <Card className="p-7">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {errors.form && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-sm text-rose-200">
                  {errors.form}
                </div>
              )}

              <Input
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="teacher@school.edu"
                icon={Mail}
                value={email}
                onChange={e => setEmail(e.target.value)}
                error={errors.email}
              />

              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                icon={Lock}
                value={password}
                onChange={e => setPassword(e.target.value)}
                error={errors.password}
              />

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                Log in
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-300">
              New to QuizBlitz?{' '}
              <Link to="/register" className="font-semibold text-violet-300 hover:text-violet-200">
                Create a host account
              </Link>
            </p>
          </Card>

          <p className="text-center text-xs text-slate-400">
            Joining as a player? No account needed —{' '}
            <Link to="/" className="font-semibold text-violet-300 hover:underline">
              enter a Game PIN here
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
