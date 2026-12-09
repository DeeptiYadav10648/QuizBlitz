import { useState } from 'react';
import { Check, FileText, RefreshCw, Sparkles, Trash2, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { quizService } from '../../services/quizService.js';
import Button from '../common/Button.jsx';
import Badge from '../common/Badge.jsx';

const ALL_TYPES = ['MCQ', 'TRUE_FALSE', 'MULTI', 'TYPE_ANSWER', 'POLL'];

export default function AIGenerateDrawer({ open, onClose, onApproveQuestions }) {
  const [sourceTab, setSourceTab] = useState('TOPIC');
  const [topic, setTopic] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [count, setCount] = useState(5);
  const [types, setTypes] = useState(['MCQ', 'TRUE_FALSE']);
  const [difficulty, setDifficulty] = useState('medium');
  const [generating, setGenerating] = useState(false);
  const [drafts, setDrafts] = useState([]);
  const [jobId, setJobId] = useState(null);
  const [regeneratingId, setRegeneratingId] = useState(null);
  const [error, setError] = useState('');

  const [history, setHistory] = useState(null);
  const [historyBusy, setHistoryBusy] = useState(false);

  async function showHistory() {
    setHistoryBusy(true);
    try {
      const data = await quizService.listAIJobs({ limit: 20 });
      setHistory(data.items);
    } catch (err) {
      toast.error(err.message || 'Could not load AI history');
    } finally {
      setHistoryBusy(false);
    }
  }

  async function openJob(id) {
    setHistoryBusy(true);
    try {
      const job = await quizService.getAIJob(id);
      setDrafts(job.draftQuestions.map((question, index) => ({
        ...question, _jobIndex: index, _draftId: id + '_' + index
      })));
      setJobId(id);
      setHistory(null);
      setError('');
    } catch (err) {
      toast.error(err.message || 'Could not reopen AI draft');
    } finally {
      setHistoryBusy(false);
    }
  }

  if (!open) return null;

  const toggleType = type => {
    setTypes(prev =>
      prev.includes(type)
        ? prev.length > 1
          ? prev.filter(t => t !== type)
          : prev
        : [...prev, type]
    );
  };

  const handleGenerate = async e => {
    e.preventDefault();
    setError('');
    if (sourceTab === 'TOPIC' && !topic.trim()) {
      setError('Enter a topic or source notes.');
      return;
    }
    if (sourceTab === 'PDF' && !pdfFile) {
      setError('Choose a text-based PDF file (max 10 MB).');
      return;
    }

    setGenerating(true);
    try {
      const data = await quizService.generateAI({
        topic: sourceTab === 'TOPIC' ? topic.trim() : undefined,
        pdfFile: sourceTab === 'PDF' ? pdfFile : undefined,
        count,
        types,
        difficulty
      });
      setDrafts((data.draftQuestions || []).map((q, i) => ({
        ...q, _jobIndex: i, _draftId: `${Date.now()}_${i}`
      })));
      setJobId(data.jobId || null);
      if (data.partial) {
        toast(
          `Only ${data.returnedCount} of ${data.requestedCount} requested drafts passed validation.`,
          { icon: '⚠️' }
        );
      } else {
        toast.success(`Generated ${data.draftQuestions?.length || 0} draft questions!`);
      }
    } catch (err) {
      const friendly = {
        AI_UNAVAILABLE: 'AI credentials (AI_API_KEY / AI_MODEL) are not configured on the server.',
        PDF_NO_TEXT: 'No extractable text found in that PDF (scanned PDFs are unsupported).',
        PDF_UNREADABLE: 'Could not read this PDF file.',
        AI_INVALID_OUTPUT: 'AI returned drafts that failed validation. Try fewer questions or different types.',
        AI_QUOTA_EXHAUSTED: 'The AI project has no available credits. Check provider billing.',
        AI_RATE_LIMITED: 'The AI provider rate limit was reached. Try again shortly.',
        AI_TIMEOUT: 'The AI provider timed out. Try requesting fewer questions.',
        AI_GENERATION_FAILED: 'The AI provider could not generate questions. Try again.'
      };
      const msg = friendly[err.code] || err.message;
      setError(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const approveOne = draft => {
    const { _draftId, _jobIndex, ...clean } = draft;
    onApproveQuestions([clean]);
    setDrafts(prev => prev.filter(d => d._draftId !== _draftId));
    toast.success('Question added to quiz');
  };

  const approveAll = () => {
    const clean = drafts.map(({ _draftId, _jobIndex, ...rest }) => rest);
    onApproveQuestions(clean);
    setDrafts([]);
    toast.success(`Added ${clean.length} questions to quiz`);
    onClose();
  };

  const regenerateOne = async (draft, index) => {
    if (!jobId || regeneratingId) return;
    const jobIndex = draft._jobIndex ?? index;
    setRegeneratingId(draft._draftId);
    try {
      const data = await quizService.regenerateAI(jobId, jobIndex, draft.type);
      setDrafts(prev =>
        prev.map(item =>
          item._draftId === draft._draftId
            ? { ...data.draftQuestion, _jobIndex: jobIndex,
              _draftId: `${Date.now()}_${jobIndex}_regen` }
            : item
        )
      );
      toast.success('Question regenerated');
    } catch (err) {
      const friendly = {
        AI_JOB_NOT_READY: 'This draft can no longer be regenerated. Generate a new set.',
        AI_INVALID_OUTPUT: 'The AI replacement failed validation. Try again.',
        AI_QUOTA_EXHAUSTED: 'The AI project has no available credits. Check provider billing.',
        AI_RATE_LIMITED: 'The AI provider rate limit was reached. Try again shortly.',
        AI_TIMEOUT: 'The AI provider timed out while regenerating this question. Try again.',
        AI_GENERATION_FAILED: 'The AI provider could not regenerate this question. Try again.'
      };
      toast.error(friendly[err.code] || err.message || 'Could not regenerate question');
    } finally {
      setRegeneratingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="arena-glass flex h-full w-full max-w-xl flex-col overflow-hidden border-l border-violet-400/30 p-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-300" />
            <h2 className="font-display text-xl font-bold text-white">AI Question Generator</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
          <Button size="sm" variant="secondary" loading={historyBusy} onClick={showHistory}>
            Recent AI jobs
          </Button>
          {history && (
            <ul className="space-y-2 text-sm text-slate-200">
              {!history.length && <li>No recent jobs.</li>}
              {history.map(job => (
                <li key={job._id} className="flex items-center justify-between gap-2">
                  <span>{job.source} · {new Date(job.createdAt).toLocaleString()} · {job.status}</span>
                  {job.status === 'COMPLETED' && (
                    <Button size="sm" variant="secondary" disabled={historyBusy} onClick={() => {
                      if (!drafts.length || window.confirm('Replace the current review with drafts from this job?')) {
                        openJob(job._id);
                      }
                    }}>
                      Reopen
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={handleGenerate} className="space-y-4">
            {/* Source tabs */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/30 p-1">
              {['TOPIC', 'PDF'].map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSourceTab(tab)}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    sourceTab === tab
                      ? 'bg-violet-600 text-white shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab === 'TOPIC' ? 'Topic / Notes' : 'Upload PDF'}
                </button>
              ))}
            </div>

            {sourceTab === 'TOPIC' ? (
              <textarea
                rows={4}
                maxLength={2000}
                placeholder="e.g. Operating Systems — Deadlocks, Coffman conditions, Banker's algorithm..."
                value={topic}
                onChange={e => setTopic(e.target.value)}
                className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 p-3 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
              />
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-400/40 bg-[#0F0A2D]/70 p-6 text-center hover:bg-white/5">
                <Upload className="h-7 w-7 text-violet-300" />
                <span className="text-sm font-semibold text-white">
                  {pdfFile ? pdfFile.name : 'Click to upload a PDF (max 10 MB)'}
                </span>
                <span className="text-xs text-slate-400">
                  Server extracts up to 12,000 characters of text
                </span>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={e => setPdfFile(e.target.files?.[0] || null)}
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Question Count (1–20)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={count}
                  onChange={e => setCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3 py-2 text-sm text-white outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={e => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3 py-2 text-sm text-white outline-none"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Question Types
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_TYPES.map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleType(t)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      types.includes(t)
                        ? 'border-violet-400 bg-violet-500/30 text-white'
                        : 'border-white/15 bg-white/5 text-slate-400'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <Button type="submit" size="lg" loading={generating} className="w-full">
              <FileText className="h-4 w-4" /> Generate Drafts
            </Button>
          </form>

          {/* Draft review list */}
          {drafts.length > 0 && (
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-white">
                  Review Drafts ({drafts.length})
                </h3>
                <Button size="sm" variant="success" onClick={approveAll}>
                  Approve All
                </Button>
              </div>

              {drafts.map((draft, index) => (
                <div
                  key={draft._draftId}
                  className="space-y-2 rounded-2xl border border-white/15 bg-white/5 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="violet">{draft.type}</Badge>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => regenerateOne(draft, index)}
                        disabled={Boolean(regeneratingId)}
                        className="rounded-lg bg-violet-500/20 p-1.5 text-violet-300 hover:bg-violet-500/30 disabled:opacity-40"
                        title="Regenerate question"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${
                            regeneratingId === draft._draftId ? 'animate-spin' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => approveOne(draft)}
                        className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                        title="Approve and add"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts(prev => prev.filter(d => d._draftId !== draft._draftId))
                        }
                        className="rounded-lg bg-rose-500/20 p-1.5 text-rose-300 hover:bg-rose-500/30"
                        title="Discard draft"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-white">{draft.text}</p>
                  {draft.options?.length > 0 && (
                    <ul className="space-y-1 text-xs text-slate-300">
                      {draft.options.map(opt => (
                        <li
                          key={opt.id}
                          className={opt.isCorrect ? 'font-bold text-emerald-300' : ''}
                        >
                          • {opt.text} {opt.isCorrect ? '✓' : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                  {draft.acceptedAnswers?.length > 0 && (
                    <p className="text-xs text-emerald-300">
                      Accepted: {draft.acceptedAnswers.join(', ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
