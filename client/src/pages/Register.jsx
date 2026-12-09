import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, Sparkles, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth.js';
import Navbar from '../components/common/Navbar.jsx';
import Card from '../components/common/Card.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
    if (!next.password && (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9\s]/.test(password))) {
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

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
              <Sparkles className="h-3.5 w-3.5" /> Free Host Account
            </span>
            <h1 className="font-display text-3xl font-bold text-white">Create your account</h1>
            <p className="text-sm text-slate-300">
              Generate AI quizzes, host up to 300 players, and export instant analytics.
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
                label="Full name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Ms. Sharma"
                icon={User}
                value={name}
                onChange={e => setName(e.target.value)}
                error={errors.name}
              />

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
                autoComplete="new-password"
                placeholder="At least 8 characters"
                icon={Lock}
                value={password}
                onChange={e => setPassword(e.target.value)}
                error={errors.password}
                hint="At least 8 characters, max 72 bytes; include uppercase, lowercase, number and special character."
              />

              <Input
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your password"
                icon={Lock}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                error={errors.confirmPassword}
              />

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                Create account
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-300">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-violet-300 hover:text-violet-200">
                Log in
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}
