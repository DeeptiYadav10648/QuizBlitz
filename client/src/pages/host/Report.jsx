import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Download,
  RefreshCw,
  Trophy,
  Users
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import toast from 'react-hot-toast';
import { gameService } from '../../services/gameService.js';
import Navbar from '../../components/common/Navbar.jsx';
import Card from '../../components/common/Card.jsx';
import Button from '../../components/common/Button.jsx';
import Badge from '../../components/common/Badge.jsx';
import Spinner from '../../components/common/Spinner.jsx';

export default function Report() {
  const { gameId } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notReady, setNotReady] = useState(false);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('rank');
  const [sortAsc, setSortAsc] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const loadReport = useCallback(async signal => {
    setLoading(true);
    setNotReady(false);
    try {
      const data = await gameService.getReport(gameId, { page, limit: 20, sort: sortAsc ? sortBy : '-' + sortBy }, signal);
      if (!signal?.aborted) setReport(data);
    } catch (err) {
      if (signal?.aborted) return;
      if (err.code === 'REPORT_NOT_READY') {
        setNotReady(true);
      } else {
        toast.error(err.message || 'Failed to load report');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [gameId, page, sortAsc, sortBy]);

  useEffect(() => {
    const controller = new AbortController();
    loadReport(controller.signal);
    return () => controller.abort();
  }, [loadReport]);

  const summary = report?.summary ?? (report && {
    playerCount: report.playerCount,
    questionCount: report.questions.length,
    avgScore: 0,
    avgAccuracy: 0
  });

  const chartData = useMemo(() => {
    if (!report) return [];
    return (report.questions || []).map(q => ({
      name: `Q${q.index + 1}`,
      accuracy: q.accuracy === null ? 0 : Math.round(q.accuracy * 100),
      answered: q.answered,
      text: q.text
    }));
  }, [report]);

  const toggleSort = column => {
    setPage(1);
    if (sortBy === column) {
      setSortAsc(prev => !prev);
    } else {
      setSortBy(column);
      setSortAsc(column !== 'score');
    }
  };

  const handleCsv = async () => {
    setDownloading(true);
    try {
      await gameService.downloadReportCsv(gameId);
      toast.success('CSV downloaded');
    } catch (err) {
      toast.error(err.message || 'Failed to download CSV');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/host/games"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Game History
          </Link>
          {report && (
            <Button onClick={handleCsv} loading={downloading}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          )}
        </div>

        {loading ? (
          <Spinner label="Generating game analytics..." size="lg" />
        ) : notReady ? (
          <Card className="mx-auto max-w-md space-y-4 p-8 text-center">
            <AlertTriangle className="mx-auto h-12 w-12 text-amber-300" />
            <h1 className="font-display text-2xl font-bold text-white">Report Not Ready Yet</h1>
            <p className="text-sm text-slate-300">
              Finish the live game in the projector screen so final scores and round batches are
              persisted.
            </p>
            <div className="flex justify-center gap-3">
              <Button onClick={() => loadReport()} variant="secondary">
                <RefreshCw className="h-4 w-4" /> Retry
              </Button>
              <Link to={`/host/game/${gameId}`}>
                <Button>Open Projector</Button>
              </Link>
            </div>
          </Card>
        ) : report ? (
          <>
            <div>
              <h1 className="font-display text-3xl font-bold text-white">{report.title}</h1>
              <p className="text-sm text-slate-300">
                {[
                  report.hostName && `Hosted by ${report.hostName}`,
                  report.endedAt && `Completed ${new Date(report.endedAt).toLocaleString()}`,
                  report.durationSec != null && `${Math.floor(report.durationSec / 60)}m ${Math.floor(report.durationSec % 60)}s`
                ].filter(Boolean).join(' · ')}
              </p>
            </div>

            {/* Summary KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Total Players
                </p>
                <p className="flex items-center gap-2 font-display text-3xl font-extrabold text-white">
                  <Users className="h-6 w-6 text-violet-300" /> {summary.playerCount}
                </p>
              </Card>
              <Card className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Questions Played
                </p>
                <p className="font-display text-3xl font-extrabold text-white">
                  {summary.questionCount}
                </p>
              </Card>
              <Card className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Average Score
                </p>
                <p className="font-display text-3xl font-extrabold text-amber-300">
                  {summary.avgScore.toLocaleString()}
                </p>
              </Card>
              <Card className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Avg Accuracy
                </p>
                <p className="font-display text-3xl font-extrabold text-emerald-300">
                  {summary.avgAccuracy}%
                </p>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Per-question Accuracy Chart */}
              <Card className="lg:col-span-7 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  Accuracy per Question (%)
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="name" stroke="#CBD5E1" fontSize={12} />
                      <YAxis domain={[0, 100]} stroke="#CBD5E1" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#120B36',
                          borderColor: '#7C3AED',
                          borderRadius: '12px',
                          color: '#fff'
                        }}
                      />
                      <Bar dataKey="accuracy" fill="#8B5CF6" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Hardest 3 Questions */}
              <Card className="lg:col-span-5 space-y-4">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <AlertTriangle className="h-5 w-5 text-amber-300" /> Hardest Questions
                </h2>
                {report.hardest?.length === 0 ? (
                  <p className="text-sm text-slate-300">No graded questions in this session.</p>
                ) : (
                  <div className="space-y-3">
                    {report.hardest.map(q => (
                      <div
                        key={q.index}
                        className="rounded-2xl border border-white/10 bg-white/5 p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone="amber">Q{q.index + 1}</Badge>
                          <span className="text-xs font-bold text-rose-300">
                            {Math.round((q.accuracy ?? 0) * 100)}% accuracy
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-white">{q.text}</p>
                        <p className="text-xs text-slate-400">{q.answered} responses recorded</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Player Results Table */}
            <Card className="overflow-x-auto p-0">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <Trophy className="h-5 w-5 text-amber-300" /> Player Results
                </h2>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('rank')}
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        Rank <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('nickname')}
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        Nickname <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('score')}
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        Score <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3">Correct</th>
                    <th className="px-5 py-3">Avg. time</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {report.players.map(p => (
                    <tr key={p.playerId} className="hover:bg-white/5">
                      <td className="px-5 py-3.5 font-display font-bold text-white">
                        {p.rank ? `#${p.rank}` : '—'}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-white">{p.nickname}</td>
                      <td className="px-5 py-3.5 font-display font-bold text-amber-300">
                        {p.score.toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5">{p.correctCount}</td>
                      <td className="px-5 py-3.5">{((p.averageResponseMs ?? 0) / 1000).toFixed(2)}s</td>
                      <td className="px-5 py-3.5">
                        {p.kicked ? (
                          <Badge tone="rose">Kicked</Badge>
                        ) : (
                          <Badge tone="emerald">Completed</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.playerPagination?.totalPages > 1 && (
                <nav aria-label="Player results pages" className="flex items-center justify-between gap-3 px-5 py-4">
                  <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <span className="text-sm text-slate-200">{page} / {report.playerPagination.totalPages}</span>
                  <Button size="sm" variant="secondary" disabled={page >= report.playerPagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
                </nav>
              )}
            </Card>
          </>
        ) : null}
      </main>
    </div>
  );
}
