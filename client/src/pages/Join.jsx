import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Sparkles, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { gameService } from '../services/gameService.js';
import { PLAYER_SESSION_KEY } from '../services/api.js';
import Navbar from '../components/common/Navbar.jsx';
import Card from '../components/common/Card.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ArenaMascot from '../components/game/ArenaMascot.jsx';

const NICKNAME_REGEX = /^[\p{L}\p{N} _-]+$/u;

export default function Join() {
  const { pin = '' } = useParams();
  const navigate = useNavigate();
  const [nickname, setNickname] = useState('');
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
      const data = await gameService.join(pin, cleanName);
      localStorage.setItem(
        PLAYER_SESSION_KEY,
        JSON.stringify({
          gameId: data.gameId,
          playerId: data.playerId,
          playerToken: data.playerToken,
          pin,
          nickname: cleanName
        })
      );
      toast.success("You're in!");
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
    <div className="arena-stage min-h-screen flex flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Change Game PIN
          </Link>

          <Card className="p-7">
            <ArenaMascot className="arena-mascot-small mx-auto" />
            <div className="mb-6 text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-bold tracking-widest text-violet-200">
                <Sparkles className="h-3.5 w-3.5" /> PIN {validPin ? `${pin.slice(0, 3)} ${pin.slice(3)}` : 'INVALID'}
              </span>
              <h1 className="font-display text-2xl font-bold text-white">Pick your nickname</h1>
              <p className="text-sm text-slate-300">
                This is what everyone will see on the projector leaderboard.
              </p>
            </div>

            {!validPin ? (
              <div className="space-y-4 text-center">
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-sm text-rose-200">
                  The Game PIN in this link is invalid. Please enter a 6-digit PIN.
                </p>
                <Link to="/">
                  <Button className="w-full">Back to PIN Entry</Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleJoin} className="space-y-4" noValidate>
                <Input
                  label="Nickname"
                  name="nickname"
                  type="text"
                  maxLength={15}
                  autoFocus
                  placeholder="e.g. Aarav_99"
                  icon={UserCheck}
                  value={nickname}
                  onChange={e => {
                    setNickname(e.target.value);
                    if (error) setError('');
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

                <Button type="submit" size="lg" loading={joining} className="w-full">
                  {joining ? 'Looking for game…' : 'Enter Arena'}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
