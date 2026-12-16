import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  ChartNoAxesColumnIncreasing,
  Download,
  RefreshCw,
  Target,
  Trophy,
  Users,
  Zap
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
import { useReducedMotion } from 'framer-motion';
import { gameService } from '../../services/gameService.js';
import Navbar from '../../components/common/Navbar.jsx';
import Card from '../../components/common/Card.jsx';
import Button from '../../components/common/Button.jsx';
import Badge from '../../components/common/Badge.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import './HostEditorial.css';

export default function Report() {
  const { gameId } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notReady, setNotReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('rank');
  const [sortAsc, setSortAsc] = useState(true);
  const reduceMotion = useReducedMotion();
  const [downloading, setDownloading] = useState(false);

  const loadReport = useCallback(async signal => {
    setLoading(true);
    setNotReady(false);
    setLoadError('');
    try {
      const data = await gameService.getReport(gameId, { page, limit: 20, sort: sortAsc ? sortBy : '-' + sortBy }, signal);
      if (!signal?.aborted) setReport(data);
    } catch (err) {
      if (signal?.aborted) return;
      if (err.code === 'REPORT_NOT_READY') {
        setNotReady(true);
      } else {
        setLoadError(err.message || 'Failed to load report');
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
    return (report.questions || []).filter(q => Number.isFinite(q.accuracy)).map(q => ({
      name: `Q${q.index + 1}`,
      accuracy: Math.round(q.accuracy * 100)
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
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-7 sm:px-6 sm:py-9">
        <header className="host-editorial-header">
          <Link to="/host/games" className="host-editorial-back">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Game History
          </Link>
          <div className="report-titlebar">
            <div className="min-w-0">
              {report && <p className="report-kicker">Game report</p>}
              <h1>{report?.title || 'Game report'}</h1>
              {report && (
                <p className="report-meta">
                  {[
                    report.hostName && `Hosted by ${report.hostName}`,
                    report.endedAt && `Completed ${new Date(report.endedAt).toLocaleString()}`,
                    report.durationSec != null && `${Math.floor(report.durationSec / 60)}m ${Math.floor(report.durationSec % 60)}s`
                  ].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            {report && !notReady && !loadError && (
              <Button onClick={handleCsv} loading={downloading} className="shrink-0">
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            )}
          </div>
        </header>

        {loading ? (
          <Spinner label="Generating game analytics..." size="lg" />
        ) : notReady ? (
          <Card className="mx-auto max-w-md space-y-4 p-8 text-center">
            <AlertTriangle className="mx-auto h-12 w-12 text-amber-300" />
            <h2 className="font-display text-2xl font-bold text-white">Report not ready yet</h2>
            <p className="text-sm text-slate-300">
              Finish the game from the host screen to save scores and round results.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => loadReport()} variant="secondary">
                <RefreshCw className="h-4 w-4" /> Retry
              </Button>
              <Link to={`/host/game/${gameId}`} className="arena-btn-primary inline-flex items-center rounded-lg px-4 py-2 text-sm font-bold text-white">
                Open Projector
              </Link>
            </div>
          </Card>
        ) : loadError ? (
          <Card className="mx-auto max-w-md space-y-4 p-8 text-center" role="alert">
            <h2 className="font-display text-xl font-bold text-white">Couldn’t load the report</h2>
            <p className="text-sm text-slate-300">{loadError}</p>
            <Button variant="secondary" onClick={() => loadReport()}><RefreshCw className="h-4 w-4" /> Retry</Button>
          </Card>
        ) : report ? (
          <>
            <dl className="report-stats">
              {[
                { label: 'Players', icon: Users, value: summary.playerCount, tone: 'lilac' },
                { label: 'Questions played', icon: ChartNoAxesColumnIncreasing, value: summary.questionCount, tone: 'mint' },
                { label: 'Average score', icon: Zap, value: summary.playerCount && summary.questionCount ? summary.avgScore.toLocaleString() : '—', tone: 'coral' },
                { label: 'Average accuracy', icon: Target, value: chartData.length ? `${summary.avgAccuracy}%` : '—', tone: 'lime' }
              ].map(({ label, icon: Icon, value, tone }) => (
                <div className="report-stat" data-tone={tone} key={label}>
                  <dt><Icon size={17} aria-hidden="true" /> {label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            {chartData.length ? (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Per-question Accuracy Chart */}
              <Card className="min-w-0 space-y-4 lg:col-span-7">
                <h2 className="builder-panel-heading">
                  Accuracy per question
                </h2>
                <div className="h-72 w-full overflow-clip">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="#d7d0bf" />
                      <XAxis dataKey="name" stroke="#555364" fontSize={12} />
                      <YAxis domain={[0, 100]} tickFormatter={value => value + '%'} stroke="#555364" fontSize={12} width={45} />
                      <Tooltip
                        formatter={value => [value + '%', 'Accuracy']}
                        cursor={{ fill: '#efecff' }}
                        contentStyle={{
                          backgroundColor: '#fffdf5',
                          borderColor: '#171723',
                          borderRadius: '8px',
                          color: '#171723'
                        }}
                      />
                      <Bar dataKey="accuracy" fill="#3a38e8" maxBarSize={52} radius={[5, 5, 0, 0]} isAnimationActive={!reduceMotion} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Hardest 3 Questions */}
              <Card className="min-w-0 space-y-4 lg:col-span-5">
                <h2 className="builder-panel-heading">
                  Hardest questions
                </h2>
                {!report.hardest?.length ? (
                  <p className="text-sm text-slate-300">No graded questions in this session.</p>
                ) : (
                  <div className="space-y-3">
                    {report.hardest.map(q => (
                      <div
                        key={q.index}
                        className="report-question space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone="amber">Q{q.index + 1}</Badge>
                          <span className="text-xs font-bold text-rose-300">
                            {Math.round((q.accuracy ?? 0) * 100)}% accuracy
                          </span>
                        </div>
                        <p className="break-words text-sm font-semibold text-white">{q.text}</p>
                        <p className="text-xs text-slate-400">{q.answered} {q.answered === 1 ? 'response' : 'responses'}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
            ) : (
              <section className="report-empty">
                <span className="report-empty-mark"><ChartNoAxesColumnIncreasing size={25} aria-hidden="true" /></span>
                <div>
                  <h2>{summary.questionCount ? 'No graded answers yet' : 'No rounds played'}</h2>
                  <p>{summary.questionCount
                    ? 'Accuracy and hardest questions appear once players answer a scored question.'
                    : 'Accuracy and question breakdowns will appear in reports for games with completed rounds.'}</p>
                </div>
              </section>
            )}

            <Card className="p-0">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <h2 className="builder-panel-heading flex items-center gap-2">
                  <Trophy className="h-5 w-5" aria-hidden="true" /> Player results
                </h2>
              </div>
              {report.players.length ? (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Player results table">
              <table className="w-full min-w-[37rem] text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3" aria-sort={sortBy === 'rank' ? (sortAsc ? 'ascending' : 'descending') : undefined}>
                      <button
                        type="button"
                        onClick={() => toggleSort('rank')}
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        Rank <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3" aria-sort={sortBy === 'nickname' ? (sortAsc ? 'ascending' : 'descending') : undefined}>
                      <button
                        type="button"
                        onClick={() => toggleSort('nickname')}
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        Nickname <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3" aria-sort={sortBy === 'score' ? (sortAsc ? 'ascending' : 'descending') : undefined}>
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
              </div>
              ) : <p className="px-5 py-6 text-sm text-slate-300">No players joined this game.</p>}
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
