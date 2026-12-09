import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Eye, Library as LibraryIcon, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { quizService } from '../services/quizService.js';
import Navbar from '../components/common/Navbar.jsx';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import Modal from '../components/common/Modal.jsx';
import Spinner from '../components/common/Spinner.jsx';

export default function Library() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(null);
  const [copyingId, setCopyingId] = useState(null);

  const loadLibrary = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const data = await quizService.listLibrary({
          page,
          limit: 12,
          sort: '-createdAt',
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(subject.trim() ? { subject: subject.trim() } : {})
        });
        setItems(data.items || []);
        setMeta({ page: data.page || 1, totalPages: data.totalPages || 1, total: data.total || 0 });
      } catch (err) {
        toast.error(err.message || 'Failed to load public library');
      } finally {
        setLoading(false);
      }
    },
    [search, subject]
  );

  useEffect(() => {
    const timer = setTimeout(() => loadLibrary(1), 220);
    return () => clearTimeout(timer);
  }, [loadLibrary]);

  const handlePreview = async id => {
    try {
      const detail = await quizService.getLibraryItem(id);
      setPreview(detail);
    } catch (err) {
      toast.error(err.message || 'Could not load quiz details');
    }
  };

  const handleCopy = async quizId => {
    setCopyingId(quizId);
    try {
      const copy = await quizService.duplicate(quizId);
      toast.success('Copied to your quizzes!');
      navigate(`/host/quizzes/${copy._id}/edit`);
    } catch (err) {
      toast.error(err.message || 'Could not copy quiz');
    } finally {
      setCopyingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Public Quiz Library</h1>
          <p className="text-sm text-slate-300">
            Browse community quizzes and copy any template into your own library.
          </p>
        </div>

        <Card className="grid gap-3 p-4 sm:grid-cols-12">
          <div className="relative sm:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search public quizzes..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
            />
          </div>
          <div className="sm:col-span-5">
            <input
              type="text"
              placeholder="Filter by exact subject (e.g. Science)"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-4 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
            />
          </div>
        </Card>

        {loading ? (
          <Spinner label="Loading public quizzes..." size="lg" />
        ) : items.length === 0 ? (
          <Card className="py-14 text-center space-y-3">
            <LibraryIcon className="mx-auto h-12 w-12 text-violet-300" />
            <h2 className="font-display text-xl font-bold text-white">No public quizzes found</h2>
            <p className="text-sm text-slate-300">
              Try clearing your filters or publish one of your own quizzes as Public.
            </p>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(item => (
              <Card key={item.id} className="flex flex-col justify-between gap-4 p-0 overflow-hidden">
                <div>
                  <div className="relative h-36 bg-gradient-to-br from-indigo-700/60 to-violet-900/70">
                    {item.coverUrl ? (
                      <img
                        src={item.coverUrl}
                        loading="lazy"
                        decoding="async"
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center font-display text-2xl font-bold text-white/30">
                        QuizBlitz
                      </div>
                    )}
                    {item.subject && (
                      <div className="absolute left-3 top-3">
                        <Badge tone="sky">{item.subject}</Badge>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 p-5 pb-0">
                    <h3 className="truncate font-display text-lg font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="line-clamp-2 min-h-[2.5rem] text-xs text-slate-300">
                      {item.description || 'Community quiz template'}
                    </p>
                    <p className="text-xs font-semibold text-violet-300">
                      {item.questionCount ?? 0} questions
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 p-5 pt-2">
                  <Button variant="secondary" size="sm" onClick={() => handlePreview(item.id)}>
                    <Eye className="h-4 w-4" /> Preview
                  </Button>
                  <Button
                    size="sm"
                    loading={copyingId === item.id}
                    onClick={() => handleCopy(item.id)}
                  >
                    <Copy className="h-4 w-4" /> Copy
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <Button
              size="sm"
              variant="secondary"
              disabled={meta.page <= 1}
              onClick={() => loadLibrary(meta.page - 1)}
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
              onClick={() => loadLibrary(meta.page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </main>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.title || 'Quiz Preview'}
      >
        {preview && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {preview.subject && <Badge tone="sky">{preview.subject}</Badge>}
              <Badge tone="violet">{preview.questionCount ?? 0} questions</Badge>
            </div>
            <p className="text-sm text-slate-300">
              {preview.description || 'No description provided.'}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setPreview(null)}>
                Close
              </Button>
              <Button
                loading={copyingId === preview.id}
                onClick={() => handleCopy(preview.id)}
              >
                <Copy className="h-4 w-4" /> Copy to My Quizzes
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
