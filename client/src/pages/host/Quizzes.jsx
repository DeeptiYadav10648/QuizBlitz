import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Copy,
  Edit3,
  Globe,
  Lock,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { quizService } from '../../services/quizService.js';
import { gameService } from '../../services/gameService.js';
import Navbar from '../../components/common/Navbar.jsx';
import Card from '../../components/common/Card.jsx';
import Button from '../../components/common/Button.jsx';
import Badge from '../../components/common/Badge.jsx';
import Modal from '../../components/common/Modal.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import ProjectorModeToggle, {
  getProjectorOnlyPreference,
  setProjectorOnlyPreference
} from '../../components/game/ProjectorModeToggle.jsx';

export default function Quizzes() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [loading, setLoading] = useState(true);
  const [launchingId, setLaunchingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [projectorOnly, setProjectorOnly] = useState(getProjectorOnlyPreference);

  const handleProjectorToggle = next => {
    setProjectorOnly(next);
    setProjectorOnlyPreference(next);
  };

  const loadQuizzes = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await quizService.list({
        page,
        limit: 12,
        sort,
        ...(search.trim() ? { search: search.trim() } : {})
      });
      setQuizzes(data.items || []);
      setMeta({ page: data.page || 1, totalPages: data.totalPages || 1, total: data.total || 0 });
    } catch (err) {
      toast.error(err.message || 'Failed to load quizzes');
    } finally {
      setLoading(false);
    }
  }, [search, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadQuizzes(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [loadQuizzes]);

  const handleLaunch = async quiz => {
    setLaunchingId(quiz._id);
    try {
      const idempotencyKey = crypto.randomUUID();
      const { gameId } = await gameService.launch(quiz._id, idempotencyKey, { projectorOnly });
      toast.success('Live game lobby created!');
      navigate(`/host/game/${gameId}`);
    } catch (err) {
      toast.error(
        err.code === 'QUIZ_EMPTY'
          ? 'Add at least 1 question before hosting this quiz.'
          : err.message
      );
    } finally {
      setLaunchingId(null);
    }
  };

  const handleDuplicate = async quiz => {
    try {
      await quizService.duplicate(quiz._id);
      toast.success('Quiz duplicated!');
      loadQuizzes(meta.page);
    } catch (err) {
      toast.error(err.message || 'Could not duplicate quiz');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await quizService.remove(deleteTarget._id);
      toast.success('Quiz deleted');
      setDeleteTarget(null);
      loadQuizzes(meta.page);
    } catch (err) {
      toast.error(err.message || 'Failed to delete quiz');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">My Quizzes</h1>
            <p className="text-sm text-slate-300">
              Create, edit with AI, or launch a live 6-digit PIN battle.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/library">
              <Button variant="secondary">Explore Library</Button>
            </Link>
            <Link to="/host/quizzes/new">
              <Button>
                <Plus className="h-4 w-4" /> Create Quiz
              </Button>
            </Link>
          </div>
        </div>

        {/* Filter bar */}
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search your quizzes by title..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ProjectorModeToggle value={projectorOnly} onChange={handleProjectorToggle} />
            <select
              value={sort}
              onChange={e => setSort(e.target.value)}
              className="rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400"
            >
              <option value="-createdAt">Newest first</option>
              <option value="createdAt">Oldest first</option>
            </select>
            <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
              {meta.total} total
            </span>
          </div>
        </Card>

        {loading ? (
          <Spinner label="Loading your quizzes..." size="lg" />
        ) : quizzes.length === 0 ? (
          <Card className="py-14 text-center space-y-4">
            <Sparkles className="mx-auto h-12 w-12 text-violet-300" />
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-white">No quizzes yet</h2>
              <p className="text-sm text-slate-300">
                Build your first quiz manually or draft questions from a topic or PDF with AI.
              </p>
            </div>
            <Link to="/host/quizzes/new" className="inline-block">
              <Button size="lg">
                <Plus className="h-4 w-4" /> Create Your First Quiz
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map(quiz => (
              <Card key={quiz._id} className="flex flex-col justify-between gap-4 p-0 overflow-hidden">
                <div>
                  <div className="relative h-36 bg-gradient-to-br from-violet-700/60 via-purple-800/50 to-indigo-900/70">
                    {quiz.coverUrl ? (
                      <img
                        src={quiz.coverUrl}
                        loading="lazy"
                        decoding="async"
                        alt={quiz.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center font-display text-2xl font-bold text-white/30">
                        QuizBlitz
                      </div>
                    )}
                    <div className="absolute left-3 top-3 flex items-center gap-2">
                      <Badge tone={quiz.visibility === 'PUBLIC' ? 'emerald' : 'slate'}>
                        {quiz.visibility === 'PUBLIC' ? (
                          <>
                            <Globe className="h-3 w-3" /> Public
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" /> Private
                          </>
                        )}
                      </Badge>
                      {quiz.subject && <Badge tone="violet">{quiz.subject}</Badge>}
                    </div>
                  </div>

                  <div className="space-y-1.5 p-5 pb-0">
                    <h3 className="truncate font-display text-lg font-bold text-white">
                      {quiz.title}
                    </h3>
                    <p className="line-clamp-2 min-h-[2.5rem] text-xs text-slate-300">
                      {quiz.description || 'No description added.'}
                    </p>
                    <p className="pt-1 text-xs font-semibold text-violet-300">
                      {quiz.questionCount ?? 0} question{quiz.questionCount === 1 ? '' : 's'}
                      {' · '}{quiz.timesPlayed ?? 0} played
                      {quiz.lastPlayedAt && ' · Last played ' + new Date(quiz.lastPlayedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 p-5 pt-2">
                  <Button
                    size="sm"
                    loading={launchingId === quiz._id}
                    onClick={() => handleLaunch(quiz)}
                    className="col-span-2"
                  >
                    <Play className="h-4 w-4" /> Host Live
                  </Button>
                  <Link to={`/host/quizzes/${quiz._id}/edit`}>
                    <Button variant="secondary" size="sm" className="w-full">
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </Button>
                  </Link>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleDuplicate(quiz)}
                      title="Duplicate quiz"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      className="flex-1"
                      onClick={() => setDeleteTarget(quiz)}
                      title="Delete quiz"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={meta.page <= 1}
              onClick={() => loadQuizzes(meta.page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-slate-300">
              Page {meta.page} of {meta.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={meta.page >= meta.totalPages}
              onClick={() => loadQuizzes(meta.page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </main>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Quiz?"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-300">
            Are you sure you want to delete{' '}
            <span className="font-bold text-white">{deleteTarget?.title}</span>? Past game reports
            remain preserved.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={confirmDelete}>
              Delete Quiz
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
