import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, History, PlayCircle, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { gameService } from '../../services/gameService.js';
import Navbar from '../../components/common/Navbar.jsx';
import Card from '../../components/common/Card.jsx';
import Button from '../../components/common/Button.jsx';
import Badge from '../../components/common/Badge.jsx';
import Spinner from '../../components/common/Spinner.jsx';

export default function GameHistory() {
  const [games, setGames] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadGames = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const data = await gameService.list({
          page,
          limit: 15,
          sort: '-createdAt',
          ...(status ? { status } : {}),
          ...(search.trim() ? { search: search.trim() } : {})
        });
        setGames(data.items || []);
        setMeta({ page: data.page || 1, totalPages: data.totalPages || 1, total: data.total || 0 });
      } catch (err) {
        toast.error(err.message || 'Failed to load game history');
      } finally {
        setLoading(false);
      }
    },
    [status, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => loadGames(1), 220);
    return () => clearTimeout(timer);
  }, [loadGames]);

  const badgeTone = gameStatus => {
    if (gameStatus === 'ACTIVE') return 'emerald';
    if (gameStatus === 'ENDED') return 'violet';
    return 'amber';
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Game History</h1>
            <p className="text-sm text-slate-300">
              Resume active lobbies or open analytics reports for completed sessions.
            </p>
          </div>
          <Link to="/host/quizzes">
            <Button variant="secondary">Back to My Quizzes</Button>
          </Link>
        </div>

        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by quiz title..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
            />
          </div>
          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
            className="rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3.5 py-2.5 text-sm text-white outline-none"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ENDED">Ended</option>
            <option value="INTERRUPTED">Interrupted</option>
          </select>
        </Card>

        {loading ? (
          <Spinner label="Loading game sessions..." size="lg" />
        ) : games.length === 0 ? (
          <Card className="py-14 text-center space-y-3">
            <History className="mx-auto h-12 w-12 text-violet-300" />
            <h2 className="font-display text-xl font-bold text-white">No games recorded</h2>
            <p className="text-sm text-slate-300">Launch a quiz from My Quizzes to start a game.</p>
          </Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Quiz</th>
                  <th className="px-5 py-3.5">PIN</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Created</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {games.map(g => (
                  <tr key={g._id} className="hover:bg-white/5">
                    <td className="px-5 py-4 font-semibold text-white">{g.title}</td>
                    <td className="px-5 py-4 font-display tracking-widest text-violet-200">
                      {g.pin}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={badgeTone(g.status)}>{g.status}</Badge>
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {g.createdAt ? new Date(g.createdAt).toLocaleString() : '—'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {g.status === 'ACTIVE' ? (
                        <Link to={`/host/game/${g._id}`}>
                          <Button size="sm">
                            <PlayCircle className="h-4 w-4" /> Resume
                          </Button>
                        </Link>
                      ) : g.status === 'ENDED' ? (
                        <Link to={`/host/reports/${g._id}`}>
                          <Button size="sm" variant="secondary">
                            <BarChart3 className="h-4 w-4" /> Report
                          </Button>
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">Interrupted</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <Button
              size="sm"
              variant="secondary"
              disabled={meta.page <= 1}
              onClick={() => loadGames(meta.page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-slate-300">
              Page {meta.page} of {meta.totalPages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={meta.page >= meta.totalPages}
              onClick={() => loadGames(meta.page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
