import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Play, Save, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth.js';
import { quizService } from '../../services/quizService.js';
import { gameService } from '../../services/gameService.js';
import Navbar from '../../components/common/Navbar.jsx';
import Card from '../../components/common/Card.jsx';
import Button from '../../components/common/Button.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import QuestionList from '../../components/builder/QuestionList.jsx';
import QuestionEditor from '../../components/builder/QuestionEditor.jsx';
import AIGenerateDrawer from '../../components/builder/AIGenerateDrawer.jsx';
import ProjectorModeToggle, {
  getProjectorOnlyPreference,
  setProjectorOnlyPreference
} from '../../components/game/ProjectorModeToggle.jsx';

function makeUid() {
  return `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createBlankQuestion(type = 'MCQ') {
  if (type === 'TRUE_FALSE') {
    return {
      _uid: makeUid(),
      type,
      text: '',
      options: [
        { id: 'true', text: 'True', isCorrect: true },
        { id: 'false', text: 'False', isCorrect: false }
      ],
      acceptedAnswers: [],
      timeLimitSec: 20,
      pointsMultiplier: 1
    };
  }
  if (type === 'TYPE_ANSWER') {
    return {
      _uid: makeUid(),
      type,
      text: '',
      options: [],
      acceptedAnswers: [''],
      timeLimitSec: 30,
      pointsMultiplier: 1
    };
  }
  return {
    _uid: makeUid(),
    type,
    text: '',
    options: [
      { id: 'a', text: '', isCorrect: type !== 'POLL' },
      { id: 'b', text: '', isCorrect: type === 'MULTI' },
      { id: 'c', text: '', isCorrect: false },
      { id: 'd', text: '', isCorrect: false }
    ],
    acceptedAnswers: [],
    timeLimitSec: 20,
    pointsMultiplier: type === 'POLL' ? 0 : 1
  };
}

function validateQuestion(q) {
  if (!q.text?.trim()) return 'Question prompt cannot be empty.';
  if (q.timeLimitSec < 5 || q.timeLimitSec > 120) return 'Time limit must be between 5 and 120s.';
  if (q.type === 'TYPE_ANSWER') {
    const clean = (q.acceptedAnswers || []).map(a => a.trim()).filter(Boolean);
    if (clean.length === 0) return 'TYPE_ANSWER needs at least 1 accepted answer.';
    return null;
  }
  const opts = q.options || [];
  if (opts.some(o => !o.text?.trim())) return 'All options must have text.';
  const correctCount = opts.filter(o => o.isCorrect).length;
  if (q.type === 'POLL') {
    if (opts.length < 2) return 'Poll needs at least 2 options.';
    if (correctCount !== 0 || q.pointsMultiplier !== 0) {
      return 'Poll must have 0 correct options and 0x points.';
    }
    return null;
  }
  if (q.type === 'TRUE_FALSE' && (opts.length !== 2 || correctCount !== 1)) {
    return 'TRUE_FALSE needs 2 options and 1 correct answer.';
  }
  if (q.type === 'MULTI' && correctCount < 2) {
    return 'MULTI requires at least 2 correct options.';
  }
  if (q.type === 'MCQ' && (opts.length < 2 || correctCount !== 1)) {
    return 'MCQ requires at least 2 options and exactly 1 correct answer.';
  }
  return null;
}

function serializeQuizPayload(state) {
  return {
    title: state.title.trim(),
    description: state.description || '',
    coverUrl: state.coverUrl?.trim() ? state.coverUrl.trim() : null,
    visibility: state.visibility,
    subject: state.subject || '',
    questions: state.questions.map(q => {
      const base = {
        type: q.type,
        text: q.text.trim(),
        timeLimitSec: Number(q.timeLimitSec),
        pointsMultiplier: q.type === 'POLL' ? 0 : Number(q.pointsMultiplier),
        options:
          q.type === 'TYPE_ANSWER'
            ? []
            : q.options.map(o => ({
                id: o.id,
                text: o.text.trim(),
                isCorrect: q.type === 'POLL' ? false : Boolean(o.isCorrect)
              })),
        acceptedAnswers:
          q.type === 'TYPE_ANSWER'
            ? q.acceptedAnswers.map(a => a.trim()).filter(Boolean)
            : []
      };
      if (q.imageUrl?.trim()) base.imageUrl = q.imageUrl.trim();
      return base;
    })
  };
}

export default function QuizBuilder() {
  const { id } = useParams();
  const { user } = useAuth();
  const recoveryKey = 'quizblitz:builder:' + (user?._id ?? user?.email) + ':' + (id ?? 'new');
  const isNew = !id;
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState({
    title: '',
    description: '',
    coverUrl: '',
    visibility: 'PRIVATE',
    subject: '',
    questions: [createBlankQuestion('MCQ')]
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [etag, setEtag] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const dirtyRef = useRef(false);
  const changeVersion = useRef(0);
  const [recovery, setRecovery] = useState(null);
  const [projectorOnly, setProjectorOnly] = useState(getProjectorOnlyPreference);

  const handleProjectorToggle = next => {
    setProjectorOnly(next);
    setProjectorOnlyPreference(next);
  };
  const staleRevision = useRef(false);

  useEffect(() => {
    dirtyRef.current = false;
    staleRevision.current = false;
    try {
      setRecovery(JSON.parse(sessionStorage.getItem(recoveryKey) || 'null'));
    } catch {
      setRecovery(null);
    }
  }, [recoveryKey]);

  useEffect(() => {
    function warn(event) {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  useEffect(() => {
    if (!dirtyRef.current) return;
    try {
      sessionStorage.setItem(recoveryKey, JSON.stringify({ quiz }));
    } catch {
      // Browser storage can be unavailable. The unload warning still applies.
    }
  }, [quiz, recoveryKey]);

  function saveRecovery() {
    if (!dirtyRef.current) return;
    try {
      sessionStorage.setItem(recoveryKey, JSON.stringify({ quiz }));
      toast.success('Draft saved in this browser tab.');
    } catch {
      toast.error('Browser storage is unavailable.');
    }
  }

  function clearRecovery() {
    try { sessionStorage.removeItem(recoveryKey); } catch { /* storage unavailable */ }
    setRecovery(null);
  }

  useEffect(() => {
    if (isNew) return undefined;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await quizService.getById(id);
        if (!active) return;
        const loaded = res.quiz;
        setQuiz({
          title: loaded.title || '',
          description: loaded.description || '',
          coverUrl: loaded.coverUrl || '',
          visibility: loaded.visibility || 'PRIVATE',
          subject: loaded.subject || '',
          questions: (loaded.questions || []).map(q => ({ ...q, _uid: makeUid() }))
        });
        setEtag(res.etag);
        dirtyRef.current = false;
      } catch (err) {
        toast.error(err.message || 'Could not load quiz');
        navigate('/host/quizzes');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isNew, navigate]);

  const updateQuiz = updater => {
    dirtyRef.current = true;
    changeVersion.current += 1;
    setQuiz(prev => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
  };

  const currentQuestion = quiz.questions[selectedIndex] || null;
  const validationErrors = useMemo(
    () => quiz.questions.map(q => validateQuestion(q)),
    [quiz.questions]
  );

  const handleSave = useCallback(
    async ({ silent = false } = {}) => {
      if (!quiz.title.trim()) {
        if (!silent) toast.error('Quiz title is required.');
        return null;
      }
      const firstErrIdx = validationErrors.findIndex(Boolean);
      if (firstErrIdx !== -1) {
        if (!silent) {
          setSelectedIndex(firstErrIdx);
          toast.error(`Question ${firstErrIdx + 1}: ${validationErrors[firstErrIdx]}`);
        }
        return null;
      }
      const savedVersion = changeVersion.current;
      setSaving(true);
      try {
        const payload = serializeQuizPayload(quiz);
        if (isNew) {
          const created = await quizService.create(payload);
          if (savedVersion === changeVersion.current) {
            dirtyRef.current = false;
            clearRecovery();
          } else {
            try {
              const draft = sessionStorage.getItem(recoveryKey);
              if (draft) sessionStorage.setItem(recoveryKey.replace(/[^:]+$/, created.quiz._id), draft);
            } catch { /* storage unavailable */ }
          }
          setEtag(created.etag);
          toast.success('Quiz created!');
          navigate(`/host/quizzes/${created.quiz._id}/edit`, { replace: true });
          return created.quiz._id;
        }
        const updated = await quizService.update(id, payload, etag);
        if (savedVersion === changeVersion.current) {
          dirtyRef.current = false;
          clearRecovery();
        }
        setEtag(updated.etag);
        if (!silent) toast.success('Quiz saved!');
        return updated.quiz._id;
      } catch (err) {
        if (err.code === 'STALE_REVISION') {
          staleRevision.current = true;
          toast.error('This quiz changed in another tab. Your edits are available in this tab after reload.');
        } else if (!silent) {
          toast.error(err.message || 'Save failed');
        }
        return null;
      } finally {
        setSaving(false);
      }
    },
    [quiz, validationErrors, isNew, id, etag, navigate, recoveryKey]
  );

  // Debounced autosave for existing quizzes when valid
  useEffect(() => {
    if (isNew || loading || !dirtyRef.current || staleRevision.current) return undefined;
    if (!quiz.title.trim() || validationErrors.some(Boolean)) return undefined;
    const timer = setTimeout(() => {
      handleSave({ silent: true });
    }, 5000);
    return () => clearTimeout(timer);
  }, [quiz, isNew, loading, validationErrors, handleSave]);

  const handleTypeChange = newType => {
    if (!currentQuestion || currentQuestion.type === newType) return;
    const replacement = createBlankQuestion(newType);
    replacement._uid = currentQuestion._uid;
    replacement.text = currentQuestion.text;
    replacement.imageUrl = currentQuestion.imageUrl;
    replacement.timeLimitSec = currentQuestion.timeLimitSec;
    updateQuiz(prev => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === selectedIndex ? replacement : q))
    }));
  };

  const handleLaunchNow = async () => {
    const savedId = await handleSave({ silent: false });
    if (!savedId) return;
    try {
      const { gameId } = await gameService.launch(savedId, crypto.randomUUID(), { projectorOnly });
      navigate(`/host/game/${gameId}`);
    } catch (err) {
      toast.error(err.message || 'Unable to launch game');
    }
  };

  const handleCoverUpload = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const { url } = await quizService.uploadImage(file);
      updateQuiz({ coverUrl: url });
      toast.success('Cover image uploaded');
    } catch (err) {
      toast.error(
        err.code === 'MEDIA_UNAVAILABLE'
          ? 'Cloudinary is not configured on the server.'
          : err.message
      );
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex flex-1 items-center justify-center">
          <Spinner label="Loading quiz editor..." size="lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        {/* Top Builder Header */}
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/host/quizzes"
              onClick={event => {
                if (dirtyRef.current && !window.confirm('Leave the editor? Your local draft can be restored in this tab.')) {
                  event.preventDefault();
                }
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> My Quizzes
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="secondary" size="sm" onClick={() => setAiOpen(true)}>
                <Sparkles className="h-4 w-4 text-violet-300" /> Generate with AI
              </Button>
              {recovery && (
                <Button variant="secondary" size="sm" onClick={() => {
                  if (!window.confirm('Restore the local draft into the editor?')) return;
                  updateQuiz(recovery.quiz);
                  setRecovery(null);
                }}>
                  Restore local draft
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={saveRecovery}>
                Save local draft
              </Button>
              <Button variant="secondary" size="sm" loading={saving} onClick={() => handleSave()}>
                <Save className="h-4 w-4" /> Save
              </Button>
              <ProjectorModeToggle value={projectorOnly} onChange={handleProjectorToggle} compact />
              <Button size="sm" onClick={handleLaunchNow}>
                <Play className="h-4 w-4" /> Host Live
              </Button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <input
                type="text"
                maxLength={120}
                placeholder="Quiz title (required)..."
                value={quiz.title}
                onChange={e => updateQuiz({ title: e.target.value })}
                className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-4 py-2.5 font-display text-lg font-bold text-white placeholder-slate-400 outline-none focus:border-violet-400"
              />
            </div>
            <div className="md:col-span-3">
              <input
                type="text"
                maxLength={80}
                placeholder="Subject (e.g. Science, OS)"
                value={quiz.subject}
                onChange={e => updateQuiz({ subject: e.target.value })}
                className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-4 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-violet-400"
              />
            </div>
            <div className="md:col-span-2">
              <select
                value={quiz.visibility}
                onChange={e => updateQuiz({ visibility: e.target.value })}
                className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3 py-2.5 text-sm text-white outline-none"
              >
                <option value="PRIVATE">Private</option>
                <option value="PUBLIC">Public</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="flex h-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">
                <ImagePlus className="h-4 w-4" />
                {uploadingCover ? 'Uploading...' : 'Cover'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleCoverUpload}
                />
              </label>
            </div>
          </div>

          <input
            type="text"
            maxLength={500}
            placeholder="Short description for students or public library..."
            value={quiz.description}
            onChange={e => updateQuiz({ description: e.target.value })}
            className="w-full rounded-xl border border-white/10 bg-[#0F0A2D]/70 px-4 py-2 text-xs text-slate-200 placeholder-slate-400 outline-none focus:border-violet-400"
          />
        </Card>

        {/* 3-pane Builder */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <QuestionList
              questions={quiz.questions}
              selectedIndex={selectedIndex}
              onSelect={setSelectedIndex}
              onReorder={(next, nextIndex) => {
                updateQuiz({ questions: next });
                setSelectedIndex(nextIndex);
              }}
              onAdd={() => {
                if (quiz.questions.length >= 100) {
                  toast.error('Maximum 100 questions per quiz.');
                  return;
                }
                updateQuiz(prev => ({
                  ...prev,
                  questions: [...prev.questions, createBlankQuestion('MCQ')]
                }));
                setSelectedIndex(quiz.questions.length);
              }}
              onDuplicate={idx => {
                const copy = structuredClone(quiz.questions[idx]);
                copy._uid = makeUid();
                const next = [...quiz.questions];
                next.splice(idx + 1, 0, copy);
                updateQuiz({ questions: next });
                setSelectedIndex(idx + 1);
              }}
              onDelete={idx => {
                if (quiz.questions.length <= 1) {
                  toast.error('A quiz should keep at least 1 question.');
                  return;
                }
                updateQuiz(prev => ({
                  ...prev,
                  questions: prev.questions.filter((_, i) => i !== idx)
                }));
                setSelectedIndex(Math.max(0, idx - 1));
              }}
            />
          </div>

          <div className="lg:col-span-6">
            <QuestionEditor
              question={currentQuestion}
              validationError={validationErrors[selectedIndex]}
              onChange={updated =>
                updateQuiz(prev => ({
                  ...prev,
                  questions: prev.questions.map((q, i) => (i === selectedIndex ? updated : q))
                }))
              }
            />
          </div>

          <div className="lg:col-span-3">
            {currentQuestion && (
              <Card className="space-y-4 p-4">
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
                  Question Settings
                </h2>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Question Type
                  </label>
                  <select
                    value={currentQuestion.type}
                    onChange={e => handleTypeChange(e.target.value)}
                    className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3 py-2 text-sm text-white outline-none"
                  >
                    <option value="MCQ">MCQ (Single Correct)</option>
                    <option value="MULTI">MULTI (Partial Credit)</option>
                    <option value="TRUE_FALSE">True / False</option>
                    <option value="TYPE_ANSWER">Short Text Answer</option>
                    <option value="POLL">Poll (No Points)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Time Limit ({currentQuestion.timeLimitSec}s)
                  </label>
                  <select
                    value={currentQuestion.timeLimitSec}
                    onChange={e =>
                      updateQuiz(prev => ({
                        ...prev,
                        questions: prev.questions.map((q, i) =>
                          i === selectedIndex ? { ...q, timeLimitSec: Number(e.target.value) } : q
                        )
                      }))
                    }
                    className="w-full rounded-xl border border-violet-400/25 bg-[#0F0A2D]/90 px-3 py-2 text-sm text-white outline-none"
                  >
                    {[5, 10, 15, 20, 30, 45, 60, 90, 120].map(sec => (
                      <option key={sec} value={sec}>
                        {sec} seconds
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-300">Points</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map(mult => (
                      <button
                        key={mult}
                        type="button"
                        disabled={currentQuestion.type === 'POLL' && mult !== 0}
                        onClick={() =>
                          updateQuiz(prev => ({
                            ...prev,
                            questions: prev.questions.map((q, i) =>
                              i === selectedIndex ? { ...q, pointsMultiplier: mult } : q
                            )
                          }))
                        }
                        className={`rounded-xl border py-2 text-xs font-bold transition ${
                          currentQuestion.pointsMultiplier === mult
                            ? 'border-violet-400 bg-violet-500/30 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300'
                        } disabled:opacity-40`}
                      >
                        {mult === 0 ? '0x' : mult === 1 ? '1x' : '2x'}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      </main>

      <AIGenerateDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onApproveQuestions={approved => {
          const withUids = approved.map(q => ({ ...q, _uid: makeUid() }));
          updateQuiz(prev => ({
            ...prev,
            questions: [...prev.questions, ...withUids]
          }));
        }}
      />
    </div>
  );
}
