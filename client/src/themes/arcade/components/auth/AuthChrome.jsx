import { ArrowRight, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../common/Logo.jsx';

export function AuthPageShell({ title, description, children }) {
  return (
    <div className="arena-stage min-h-screen text-white">
      <header className="arena-navbar border-b border-white/10">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo />
          <a href="/#join-card" className="paper-link-button inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold">
            <Ticket size={16} aria-hidden="true" /> Join with a PIN
          </a>
        </div>
      </header>
      <main className="mx-auto grid max-w-5xl gap-5 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:py-14">
        <section className="auth-panel">
          <div className="auth-panel-marks" aria-hidden="true"><span>▲</span><span>●</span><span>■</span></div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-3 max-w-[34ch] text-sm leading-relaxed sm:text-base">{description}</p>
        </section>
        {children}
      </main>
    </div>
  );
}

export function AuthCardShell({ title, children }) {
  return (
    <section className="arena-glass auth-form min-w-0 rounded-2xl p-5 sm:p-7">
      <h2 className="mb-5 font-display text-2xl font-bold tracking-tight text-white">{title}</h2>
      {children}
    </section>
  );
}

export function AuthSwitchLink({ promptText, linkTo, linkLabel }) {
  return (
    <p className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-4 text-sm text-slate-300">
      {promptText}{' '}
      <Link to={linkTo} className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:underline">
        {linkLabel} <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </p>
  );
}
