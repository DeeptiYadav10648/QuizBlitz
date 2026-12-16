import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, CalendarDays, Flag, History, PlayCircle, Search, Ticket } from 'lucide-react';
import { gameService } from '../../services/gameService.js';
import Navbar from '../../components/common/Navbar.jsx';
import Button from '../../components/common/Button.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import '../ArcadeWorkspace.css';

const statuses = [
  { value: '', label: 'All games' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ENDED', label: 'Completed' },
  { value: 'INTERRUPTED', label: 'Interrupted' }
];

const gameDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function SessionTicket({ game, index }) {
  const active = game.status === 'ACTIVE';
  const ended = game.status === 'ENDED';
  const StatusIcon = active ? PlayCircle : ended ? Flag : History;
  return (
    <li className="arcade-session" data-status={game.status} style={{ '--card-delay': Math.min(index, 7) * 45 + 'ms' }}>
      <div className="arcade-session-mark" aria-hidden="true"><StatusIcon size={27} /></div>
      <article className="arcade-session-body">
        <div className="arcade-session-title">
          <h3>{game.title}</h3>
          <span className="arcade-session-status">{active ? 'Active' : ended ? 'Completed' : 'Interrupted'}</span>
        </div>
        <div className="arcade-session-meta">
          <span className="arcade-mono"><Ticket size={15} aria-hidden="true" /> PIN {game.pin}</span>
          {game.createdAt && (
            <time dateTime={game.createdAt}><CalendarDays size={15} aria-hidden="true" /> {gameDate.format(new Date(game.createdAt))}</time>
          )}
        </div>
      </article>
      <div className="arcade-session-action">
        {active ? (
          <Link className="arcade-ticket-link arena-btn-primary" to={'/host/game/' + game._id}>
            Resume <ArrowRight size={16} aria-hidden="true" />
          </Link>
        ) : ended ? (
          <Link className="arcade-ticket-link paper-link-button" to={'/host/reports/' + game._id}>
            <BarChart3 size={16} aria-hidden="true" /> View report
          </Link>
        ) : <span>Session closed</span>}
      </div>
    </li>
  );
}

export default function GameHistory() {
  const [games, setGames] = useState([]);
  const [meta, setMeta] = useState({ totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError('');
    const timer = setTimeout(async () => {
      try {
        const data = await gameService.list({
          page, limit: 15, sort: '-createdAt',
          ...(status && { status }),
          ...(search.trim() && { search: search.trim() })
        });
        if (current) {
          setGames(data.items || []);
          setMeta({ totalPages: data.totalPages || 1, total: data.total || 0 });
        }
      } catch {
        if (current) setLoadError('Game history could not load.');
      } finally {
        if (current) setLoading(false);
      }
    }, 220);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [page, status, search, retry]);

  const clearFilters = () => {
    setStatus('');
    setSearch('');
    setPage(1);
  };

  const filtering = Boolean(status || search.trim());
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="arcade-workspace mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        <header className="arcade-history-hero">
          <div className="arcade-heading">
            <h1>Game <em>History</em></h1>
            <p>Pick up a live game or revisit the results from a completed session.</p>
            <Link className="arcade-text-link" to="/host/quizzes">Back to My Quizzes <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="arcade-history-art" aria-hidden="true">
            <span className="arcade-history-ticket arcade-history-ticket-back"><Flag size={36} /></span>
            <span className="arcade-history-ticket arcade-history-ticket-front"><History size={46} /></span>
          </div>
        </header>

        <section className="arcade-collection" aria-labelledby="game-sessions-heading">
          <div className="arcade-section-heading">
            <h2 id="game-sessions-heading"><Ticket size={24} aria-hidden="true" /> Sessions</h2>
            {!loading && !loadError && <span>{meta.total} {meta.total === 1 ? 'game' : 'games'}</span>}
          </div>
          <div className="arcade-filters arcade-history-filters">
            <div className="arcade-status-filters" role="group" aria-label="Filter games by status">
              {statuses.map(filter => (
                <button type="button" key={filter.value} aria-pressed={filter.value === status} onClick={() => {
                  setStatus(filter.value);
                  setPage(1);
                }}>
                  {filter.label}
                </button>
              ))}
            </div>
            <label className="arcade-search">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Search by quiz title</span>
              <input type="search" placeholder="Search by quiz title…" value={search} onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }} />
            </label>
          </div>
          {loading ? <Spinner label="Loading game history…" /> : loadError || games.length === 0 ? (
            <div className="arcade-empty">
              <History size={30} aria-hidden="true" />
              <h3>{loadError || (filtering ? 'No games match these filters' : 'No games recorded')}</h3>
              {!loadError && <p>{filtering ? 'Try a different title or game status.' : 'Launch a quiz from My Quizzes to start a game.'}</p>}
              {loadError ? <Button variant="secondary" onClick={() => setRetry(retry + 1)}>Try again</Button>
                : filtering && <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
            </div>
          ) : (
            <ul className="arcade-sessions" aria-label="Game sessions">
              {games.map((game, index) => <SessionTicket key={game._id} game={game} index={index} />)}
            </ul>
          )}
          {!loading && !loadError && meta.totalPages > 1 && (
            <nav className="arcade-pagination" aria-label="Game history pages">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span>Page {page} of {meta.totalPages}</span>
              <Button size="sm" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </nav>
          )}
        </section>
      </main>
    </div>
  );
}
