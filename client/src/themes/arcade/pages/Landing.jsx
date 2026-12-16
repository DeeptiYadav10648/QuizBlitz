import { ThemePicker } from '../../ThemePicker.jsx';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Circle, Diamond, ListChecks, QrCode, RotateCcw, Square, Triangle, Trophy, Zap } from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import ArcadeBackdrop from '../components/common/ArcadeBackdrop.jsx';
import Modal from '../components/common/Modal.jsx';
import { useAuth } from '../../../hooks/useAuth.js';
import { PLAYER_SESSION_KEY } from '../../../services/api.js';

const previewOptions = [
  { label: 'Mars', icon: Triangle, color: 'coral' },
  { label: 'Jupiter', icon: Circle, color: 'lavender' },
  { label: 'Venus', icon: Diamond, color: 'lime' },
  { label: 'Saturn', icon: Square, color: 'blue' }
];

const steps = [
  { title: 'Make a quiz', detail: 'Write your own questions or start with an AI draft.', icon: ListChecks },
  { title: 'Share the PIN', detail: 'Players join with a six-digit code or scan your QR.', icon: QrCode },
  { title: 'Play together', detail: 'Run the quiz live and see who tops the leaderboard.', icon: Trophy }
];

const info = {
  Privacy: 'Players join with a game-scoped token stored in their browser. Correct answers stay hidden until each round reveals.',
  Terms: 'Hosts control lobby access, nickname moderation, and the pace of the live game.',
  Help: 'Enter the PIN shown by your host to join a live game. Sign in to build and host your own quiz.',
  Contact: 'Reach out to your host or team lead for help with a live session.'
};

function SampleRound() {
  const [selected, setSelected] = useState(null);
  const correct = selected === 0;
  return (
    <section className="landing-preview" aria-labelledby="preview-title">
      <div className="landing-preview-frame">
        <div className="landing-preview-orbit" aria-hidden="true" />
        <div className="landing-preview-card">
          <header className="landing-preview-top">
            <span><Zap size={15} aria-hidden="true" /> Sample round</span>
            <button
              type="button"
              className="landing-preview-reset"
              onClick={() => setSelected(null)}
              aria-label="Reset sample round"
              disabled={selected === null}
            >
              <RotateCcw size={17} aria-hidden="true" />
            </button>
          </header>
          <div className="landing-preview-content">
            <h2 id="preview-title">Which planet is known as the Red Planet?</h2>
            <div className="landing-preview-options">
              {previewOptions.map(({ label, icon: Icon, color }, index) => (
                <button
                  key={label}
                  type="button"
                  className={`landing-preview-answer landing-preview-answer--${color}`}
                  onClick={() => setSelected(index)}
                  aria-pressed={selected === index}
                >
                  <Icon size={17} fill="currentColor" aria-hidden="true" />
                  {label}
                  {selected === index && correct && <Check className="landing-preview-check" size={18} aria-hidden="true" />}
                </button>
              ))}
            </div>
            <p className="landing-preview-status" role="status">
              {selected === null ? 'Pick an answer to try a round.' : correct ? 'Correct! Mars is the Red Planet.' : 'Try again. Think of a planet with rusty red soil.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Landing() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [infoModal, setInfoModal] = useState(null);

  let savedSession;
  try {
    savedSession = JSON.parse(localStorage.getItem(PLAYER_SESSION_KEY));
  } catch {
    savedSession = null;
  }

  function handleJoin(event) {
    event.preventDefault();
    if (pin.length !== 6) {
      setPinError('Enter the 6-digit game PIN shown by your host.');
      return;
    }
    navigate(`/join/${pin}`);
  }

  return (
    <div className="quiz-landing arcade-background-root">
      <ArcadeBackdrop />
      {isAuthenticated ? <div className="paper-workspace paper-navigation"><Navbar /></div> : (
        <header className="landing-header">
          <div className="landing-shell landing-header-inner">
            <Link to="/" className="landing-wordmark">
              <span className="landing-wordmark-icon"><Zap size={22} fill="currentColor" aria-hidden="true" /></span>
              QuizBlitz
            </Link>
            <nav className="landing-nav" aria-label="Main navigation">
              <a className="landing-nav-how" href="#how-it-works">How it works</a>
              <ThemePicker />
              <Link to="/login">Log in</Link>
              <Link to="/register" className="landing-nav-signup">Create account <ArrowRight size={15} aria-hidden="true" /></Link>
            </nav>
          </div>
        </header>
      )}

      <main>
        <div className="landing-shell landing-hero">
          <section className="landing-intro" aria-labelledby="landing-heading">
            <h1 id="landing-heading">Quiz night.<br /> <span>Game on.</span></h1>
            <p>Turn your class, team, or next get-together into a live quiz show.</p>

            <form id="join-card" className="landing-join" onSubmit={handleJoin}>
              <label htmlFor="landing-pin">Game PIN</label>
              <div className="landing-pin-row">
                <input
                  id="landing-pin"
                  aria-label="6-digit Game PIN"
                  aria-invalid={Boolean(pinError)}
                  aria-describedby={pinError ? 'landing-pin-error' : undefined}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="000 000"
                  value={pin.length > 3 ? `${pin.slice(0, 3)} ${pin.slice(3)}` : pin}
                  onChange={event => {
                    setPin(event.target.value.replace(/\D/g, '').slice(0, 6));
                    setPinError('');
                  }}
                />
                <button type="submit" className="landing-join-submit">
                  Join game <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
              {pinError && <p id="landing-pin-error" className="landing-pin-error" role="alert">{pinError}</p>}
            </form>

            <div className="landing-hero-links">
              {savedSession?.playerToken && savedSession?.pin && (
                <Link to="/play">Rejoin #{savedSession.pin}</Link>
              )}
              <Link to={isAuthenticated ? (user?.role === 'ADMIN' ? '/admin' : '/host/quizzes') : '/login'}>
                {isAuthenticated ? 'Open dashboard' : 'Hosting a quiz?'} <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <SampleRound />
        </div>

        <section id="how-it-works" className="landing-how" aria-labelledby="how-heading">
          <div className="landing-shell">
            <h2 id="how-heading">How it works</h2>
            <ol>
              {steps.map(({ title, detail, icon: Icon }) => (
                <li key={title}>
                  <span className="landing-step-icon"><Icon size={22} aria-hidden="true" /></span>
                  <div>
                    <h3>{title}</h3>
                    <p>{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="landing-shell landing-footer">
        <Link to="/" className="landing-wordmark"><Zap size={17} fill="currentColor" aria-hidden="true" /> QuizBlitz</Link>
        <div>
          {Object.keys(info).map(item => (
            <button key={item} type="button" onClick={() => setInfoModal(item)}>{item}</button>
          ))}
        </div>
      </footer>

      <Modal open={Boolean(infoModal)} onClose={() => setInfoModal(null)} title={infoModal || ''}>
        <p className="text-sm leading-relaxed text-slate-300">{info[infoModal]}</p>
      </Modal>
    </div>
  );
}
