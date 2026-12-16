import { ThemePicker } from '../../../ThemePicker.jsx';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown, History, LayoutGrid, Library, LogOut, Menu, Shield, X } from 'lucide-react';
import { useAuth } from '../../../../hooks/useAuth.js';
import Logo from './Logo.jsx';
import Button from './Button.jsx';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-violet-500/20 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <header className="arena-navbar sticky top-0 z-40 border-b border-white/10">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Logo to={isAuthenticated ? (user?.role === 'ADMIN' ? '/admin' : '/host/quizzes') : '/'} />

        {/* Desktop nav */}
        <nav className="hidden items-center gap-2 md:flex">
          {!isAuthenticated && (
            <>
              <a
                href="/#how-it-works"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                How it works
              </a>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExploreOpen(prev => !prev)}
                  aria-expanded={exploreOpen}
                  className="inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  Explore <ChevronDown className="h-4 w-4" />
                </button>
                {exploreOpen && (
                  <div
                    className="arena-glass absolute left-0 mt-2 w-56 rounded-2xl p-2 shadow-2xl"
                  >
                    <Link
                      to="/login"
                      onClick={() => setExploreOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                    >
                      Host Studio & AI Builder
                    </Link>
                    <Link
                      to="/library"
                      onClick={() => setExploreOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                    >
                      Public Quiz Library
                    </Link>
                    <a
                      href="/#join-card"
                      onClick={() => setExploreOpen(false)}
                      className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                    >
                      Join with Game PIN
                    </a>
                  </div>
                )}
              </div>
            </>
          )}

          {isAuthenticated && user?.role === 'HOST' && (
            <>
              <NavLink to="/host/quizzes" className={navClass}>
                <LayoutGrid className="h-4 w-4" /> My Quizzes
              </NavLink>
              <NavLink to="/library" className={navClass}>
                <Library className="h-4 w-4" /> Public Library
              </NavLink>
              <NavLink to="/host/games" className={navClass}>
                <History className="h-4 w-4" /> Game History
              </NavLink>
            </>
          )}

          {isAuthenticated && user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={navClass}>
              <Shield className="h-4 w-4" /> Admin Console
            </NavLink>
          )}
        </nav>

        {/* Right actions */}
        <div className="hidden items-center gap-3 md:flex">
          <ThemePicker />
          {!isAuthenticated ? (
            <>
              <Link to="/login" className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
                Log in
              </Link>
              <Link to="/register" className="arena-btn-primary rounded-xl px-4 py-2 text-sm font-semibold">
                Create account
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs font-semibold text-white">{user?.name}</p>
                <p className="text-[11px] uppercase tracking-wider text-violet-300">{user?.role}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" /> Log out
              </Button>
            </div>
          )}
        </div>

        <div className="md:hidden"><ThemePicker /></div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen(prev => !prev)}
          className="rounded-xl p-2 text-slate-200 hover:bg-white/10 md:hidden"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
        >
          {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {menuOpen && (
        <nav id="mobile-navigation" className="space-y-2 border-t border-white/10 bg-[#202031] px-4 py-4 md:hidden">
          {!isAuthenticated ? (
            <>
              <a
                href="/#how-it-works"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
              >
                How it works
              </a>
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
              >
                Log in
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl bg-violet-600 px-3 py-2 text-center text-sm font-semibold text-white"
              >
                Create account
              </Link>
            </>
          ) : (
            <>
              {user?.role === 'HOST' && (
                <>
                  <Link
                    to="/host/quizzes"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                  >
                    My Quizzes
                  </Link>
                  <Link
                    to="/library"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                  >
                    Public Library
                  </Link>
                  <Link
                    to="/host/games"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                  >
                    Game History
                  </Link>
                </>
              )}
              {user?.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
                >
                  Admin Console
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleLogout();
                }}
                className="w-full rounded-xl bg-white/10 px-3 py-2 text-left text-sm font-medium text-rose-300"
              >
                Log out ({user?.name})
              </button>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
