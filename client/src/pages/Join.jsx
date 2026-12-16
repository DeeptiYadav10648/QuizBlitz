import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Ticket } from 'lucide-react';
import { gameService } from '../services/gameService.js';
import { PLAYER_SESSION_KEY } from '../services/api.js';
import Navbar from '../components/common/Navbar.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import PlayerBadge, { avatarOptions } from '../components/game/PlayerBadge.jsx';
import LiveEffects from '../components/game/LiveEffects.jsx';
import '../components/game/LiveRoom.css';

const NICKNAME_REGEX = /^[\p{L}\p{N} _-]+$/u;

export default function Join() {
  const { pin = '' } = useParams();
  const navigate = useNavigate();
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState('bolt');
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [joining, setJoining] = useState(false);

  const validPin = /^\d{6}$/.test(pin);

  const validateNickname = value => {
    const trimmed = value.trim();
    if (trimmed.length < 2 || trimmed.length > 15) {
      return 'Nickname must be 2 to 15 characters.';
    }
    if (!NICKNAME_REGEX.test(trimmed)) {
      return 'Use only letters, numbers, spaces, hyphens, or underscores.';
    }
    return '';
  };

  const handleJoin = async e => {
    e.preventDefault();
    if (!validPin) {
      setError('Invalid 6-digit Game PIN.');
      return;
    }
    const validationError = validateNickname(nickname);
    if (validationError) {
      setError(validationError);
      return;
    }
    setJoining(true);
    setError('');
    setSuggestions([]);
    try {
      const cleanName = nickname.trim();
      const data = await gameService.join(pin, cleanName, avatar);
      localStorage.setItem(
        PLAYER_SESSION_KEY,
        JSON.stringify({
          gameId: data.gameId,
          playerId: data.playerId,
          playerToken: data.playerToken,
          pin,
          nickname: cleanName,
          avatar
        })
      );
      navigate('/play', { replace: true });
    } catch (err) {
      const messages = {
        GAME_NOT_FOUND: 'No active game found for that PIN.',
        LOBBY_LOCKED: 'This lobby is locked by the host.',
        GAME_FULL: 'This game has reached the 300-player capacity.',
        NICKNAME_TAKEN: 'That nickname is already taken in this game. Try another!',
        INVALID_NICKNAME: 'That nickname is not allowed. Please pick another.',
        RATE_LIMITED: 'Too many join requests. Wait a moment and retry.'
      };
      setError(messages[err.code] || err.message);
      if (err.code === 'NICKNAME_TAKEN') setSuggestions(err.details?.suggestions ?? []);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="arena-stage flex min-h-screen flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:py-14">
        <div className="w-full max-w-3xl space-y-5">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-300 hover:text-white">
            <ArrowLeft size={16} aria-hidden="true" /> Change Game PIN
          </Link>

          <section className="join-ticket">
            <div className="join-ticket-face live-stage">
              <span className="join-ticket-pin">
                <Ticket size={17} aria-hidden="true" /> {validPin ? `PIN ${pin.slice(0, 3)} ${pin.slice(3)}` : 'Invalid PIN'}
              </span>
              <PlayerBadge key={avatar} avatar={avatar} className="join-preview-badge avatar-preview" />
              <span className="join-ticket-name" aria-hidden="true">{nickname.trim() || 'Your nickname'}</span>
              <LiveEffects key={`spark-${avatar}`} variant="join" />
            </div>

            <div className="join-ticket-form">
              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Pick your nickname</h1>
              <p className="mb-6 mt-2 text-sm text-slate-300">This is the name everyone will see on the host screen.</p>
              {!validPin ? (
                <div className="space-y-4">
                  <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-sm text-rose-200">
                    The Game PIN in this link is invalid. Please enter a 6-digit PIN.
                  </p>
                  <Link to="/" className="arena-btn-primary inline-flex rounded-xl px-4 py-3 font-semibold">
                    Back to PIN Entry
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleJoin} className="space-y-4" noValidate>
                  <Input
                    label="Nickname"
                    name="nickname"
                    type="text"
                    maxLength={15}
                    autoComplete="nickname"
                    placeholder="e.g. Aarav_99"
                    value={nickname}
                    onChange={e => {
                      setNickname(e.target.value);
                      setError('');
                      setSuggestions([]);
                    }}
                    error={error}
                    hint={`${nickname.trim().length}/15 characters`}
                  />
                  {suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-2" aria-label="Available nickname suggestions">
                      {suggestions.map(name => (
                        <Button key={name} size="sm" variant="secondary" onClick={() => {
                          setNickname(name);
                          setError('');
                          setSuggestions([]);
                        }}>
                          {name}
                        </Button>
                      ))}
                    </div>
                  )}
                  <fieldset className="join-avatar-picker" disabled={joining}>
                    <legend>Pick an avatar</legend>
                    <div className="join-avatar-options">
                      {avatarOptions.map(option => (
                        <label key={option.id} className="join-avatar-option">
                          <input
                            className="sr-only"
                            type="radio"
                            name="avatar"
                            value={option.id}
                            checked={avatar === option.id}
                            onChange={() => setAvatar(option.id)}
                          />
                          <span className="join-avatar-tile">
                            <PlayerBadge avatar={option.id} />
                            <span>{option.label}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <Button type="submit" size="lg" loading={joining} className="mt-2 w-full">
                    {joining ? 'Looking for game…' : 'Enter Arena'}
                    {!joining && <ArrowRight size={18} aria-hidden="true" />}
                  </Button>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
