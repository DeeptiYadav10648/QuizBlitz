import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy, Eye, Library as LibraryIcon, RotateCcw, Search, X, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { quizService } from '../services/quizService.js';
import { getAnswerTheme } from '../utils/colors.js';
import Navbar from '../components/common/Navbar.jsx';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import Modal from '../components/common/Modal.jsx';
import Spinner from '../components/common/Spinner.jsx';
import ArcadeMascot from '../components/game/ArcadeMascot.jsx';
import './ArcadeWorkspace.css';

const practice = [
  {
    prompt: 'Which animal has three hearts?',
    choices: ['Crocodile', 'Octopus', 'Blue whale', 'Sea turtle'],
    correct: 1,
    fact: 'Two hearts pump blood to the gills. The third pumps it to the rest of the body.'
  },
  {
    prompt: 'What is the only even prime number?',
    choices: ['0', '4', '8', '2'],
    correct: 3,
    fact: 'Every even number greater than 2 has at least three divisors.'
  },
  {
    prompt: 'How many sides does a hexagon have?',
    choices: ['Six', 'Five', 'Seven', 'Eight'],
    correct: 0,
    fact: 'The prefix “hexa” means six. A honeycomb is full of hexagons.'
  }
];

function PracticeCard() {
  const [round, setRound] = useState(null);
  const [answers, setAnswers] = useState([]);
  const heading = useRef(null);
  const next = useRef(null);
  const idle = round === null;
  const finished = round === practice.length;
  const question = practice[round];
  const answered = !idle && !finished && answers.length > round;
  const correct = answered && answers[round] === question.correct;
  const score = answers.filter((choice, index) => practice[index].correct === choice).length;

  useEffect(() => {
    if (round !== null) heading.current?.focus({ preventScroll: true });
  }, [round]);

  useEffect(() => {
    if (answered) next.current?.focus({ preventScroll: true });
  }, [answered]);

  const start = () => {
    setAnswers([]);
    setRound(0);
  };

  return (
    <section className="arcade-board" aria-labelledby="library-practice-title">
      <div className="arcade-board-top">
        <span><Zap size={16} aria-hidden="true" /> Quickfire</span>
        {!idle && <span>{finished ? 'Complete' : 'Round ' + (round + 1) + ' / ' + practice.length}</span>}
      </div>
      {idle ? (
        <div className="arcade-board-idle">
          <div>
            <h2 id="library-practice-title">Ready to play?</h2>
            <p>Warm up with three practice questions.</p>
            <Button onClick={start} className="arcade-practice-cta">Play Quickfire <ArrowRight size={16} aria-hidden="true" /></Button>
          </div>
          <ArcadeMascot className="arcade-library-mascot" mood="idle" />
        </div>
      ) : finished ? (
        <div className="arcade-board-finish">
          <ArcadeMascot mood="cheer" className="arcade-finish-mascot" />
          <h2 id="library-practice-title" tabIndex={-1} ref={heading}>You scored {score} / {practice.length}</h2>
          <p>{score === practice.length ? 'Perfect round!' : 'Give it another go and see if you can beat your score.'}</p>
          <Button onClick={start}><RotateCcw size={16} aria-hidden="true" /> Play again</Button>
        </div>
      ) : (
        <div className="arcade-board-question" key={round}>
          <h2 id="library-practice-title" tabIndex={-1} ref={heading}>{question.prompt}</h2>
          <div className="arcade-answers">
            {question.choices.map((choice, index) => {
              const theme = getAnswerTheme(index);
              return (
                <button
                  type="button"
                  key={choice}
                  style={{ '--answer-color': theme.color }}
                  disabled={answered}
                  data-result={!answered ? undefined : index === question.correct ? 'correct' : index === answers[round] ? 'incorrect' : 'other'}
                  onClick={() => setAnswers(previous => previous.length === round ? [...previous, index] : previous)}
                >
                  <span aria-hidden="true">{theme.shape}</span>{choice}
                  {answered && index === question.correct && <Check size={16} aria-hidden="true" />}
                  {answered && index !== question.correct && index === answers[round] && <X size={16} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <div role="status" className="arcade-answer-feedback">
            {answered && (
              <div className="arcade-answer-reaction">
                <ArcadeMascot character={correct ? 'zip' : 'pip'} mood={correct ? 'cheer' : 'think'} />
                <p><strong>{correct ? 'Correct!' : 'Answer: ' + question.choices[question.correct] + '.'}</strong> {question.fact}</p>
              </div>
            )}
          </div>
          {answered && (
            <button ref={next} className="arena-btn-primary inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold" type="button" onClick={() => setRound(round + 1)}>
              {round === practice.length - 1 ? 'See score' : 'Next question'} <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default function Library() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [preview, setPreview] = useState(null);
  const [previewingId, setPreviewingId] = useState(null);
  const [copyingId, setCopyingId] = useState(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError('');
    const timer = setTimeout(async () => {
      try {
        const data = await quizService.listLibrary({
          page, limit: 12, sort: '-createdAt',
          ...(search.trim() && { search: search.trim() }),
          ...(subject.trim() && { subject: subject.trim() })
        });
        if (current) {
          setItems(data.items || []);
          setMeta({ totalPages: data.totalPages || 1, total: data.total || 0 });
        }
      } catch {
        if (current) setLoadError('The quiz library could not load.');
      } finally {
        if (current) setLoading(false);
      }
    }, 220);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [page, search, subject, retry]);

  const clearFilters = () => {
    setSearch('');
    setSubject('');
    setPage(1);
  };

  const handlePreview = async id => {
    setPreviewingId(id);
    try {
      setPreview(await quizService.getLibraryItem(id));
    } catch (err) {
      toast.error(err.message || 'Could not load quiz details');
    } finally {
      setPreviewingId(null);
    }
  };

  const handleCopy = async id => {
    setCopyingId(id);
    try {
      const copy = await quizService.duplicate(id);
      toast.success('Copied to your quizzes!');
      navigate('/host/quizzes/' + copy._id + '/edit');
    } catch (err) {
      toast.error(err.message || 'Could not copy quiz');
    } finally {
      setCopyingId(null);
    }
  };

  const filtering = Boolean(search.trim() || subject.trim());
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="arcade-workspace mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        <div className="arcade-library-hero">
          <div className="arcade-heading">
            <h1>Public Quiz <em>Library.</em></h1>
            <p>Pick a community quiz and make it your own. Or play a quick round while you’re here.</p>
            <a className="arcade-text-link" href="#community-quizzes">Browse quizzes <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
          <PracticeCard />
        </div>

        <section id="community-quizzes" className="arcade-collection" aria-labelledby="community-heading">
          <div className="arcade-section-heading">
            <h2 id="community-heading"><LibraryIcon size={24} aria-hidden="true" /> Community quizzes</h2>
            {!loading && !loadError && <span>{meta.total} {meta.total === 1 ? 'quiz' : 'quizzes'}</span>}
          </div>
          <div className="arcade-filters arcade-library-filters">
            <label>
              <span>Search quizzes</span>
              <div className="arcade-search"><Search size={17} aria-hidden="true" />
                <input type="search" value={search} placeholder="Search by title…" onChange={event => {
                  setSearch(event.target.value);
                  setPage(1);
                }} />
              </div>
            </label>
            <label>
              <span>Subject</span>
              <input type="text" placeholder="e.g. Science" value={subject} onChange={event => {
                setSubject(event.target.value);
                setPage(1);
              }} />
            </label>
            {filtering && <Button variant="ghost" size="sm" onClick={clearFilters}><X size={16} aria-hidden="true" /> Clear filters</Button>}
          </div>
          {loading ? <Spinner label="Loading public quizzes…" /> : loadError || items.length === 0 ? (
            <div className="arcade-empty">
              <LibraryIcon size={30} aria-hidden="true" />
              <h3>{loadError || 'No public quizzes found'}</h3>
              {!loadError && <p>{filtering ? 'Try a different title or subject.' : 'Publish a quiz to add it to the library.'}</p>}
              {loadError ? <Button variant="secondary" onClick={() => setRetry(retry + 1)}>Try again</Button>
                : filtering && <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
            </div>
          ) : (
            <div className="arcade-shelf">
              {items.map((item, index) => (
                <article key={item.id} className="arcade-quiz-card" style={{ '--card-delay': Math.min(index, 7) * 45 + 'ms' }}>
                  <div className={'arcade-quiz-cover arcade-cover-' + (index % 3)}>
                    {item.coverUrl ? <img src={item.coverUrl} loading="lazy" decoding="async" alt="" /> : (
                      <div className="arcade-cover-tiles" aria-hidden="true"><span>▲</span><span>●</span><span>◆</span></div>
                    )}
                    {item.subject && <div className="arcade-cover-subject"><Badge tone="sky">{item.subject}</Badge></div>}
                  </div>
                  <div className="arcade-quiz-detail">
                    <p className="arcade-mono">{item.questionCount ?? 0} {item.questionCount === 1 ? 'question' : 'questions'}</p>
                    <h3>{item.title}</h3>
                    {item.description && <p className="line-clamp-2 text-sm text-slate-300">{item.description}</p>}
                  </div>
                  <div className="arcade-card-actions">
                    <Button size="sm" variant="secondary" loading={previewingId === item.id} disabled={Boolean(previewingId)} onClick={() => handlePreview(item.id)}>
                      <Eye size={16} aria-hidden="true" /> Preview
                    </Button>
                    <Button size="sm" loading={copyingId === item.id} disabled={Boolean(copyingId)} onClick={() => handleCopy(item.id)}>
                      <Copy size={16} aria-hidden="true" /> Copy
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {!loading && !loadError && meta.totalPages > 1 && (
            <nav className="arcade-pagination" aria-label="Library pages">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span>Page {page} of {meta.totalPages}</span>
              <Button variant="secondary" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </nav>
          )}
        </section>
      </main>

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title || 'Quiz Preview'}>
        {preview && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {preview.subject && <Badge tone="sky">{preview.subject}</Badge>}
              <Badge tone="violet">{preview.questionCount ?? 0} questions</Badge>
            </div>
            <p className="text-sm text-slate-300">{preview.description || 'Copy this quiz to view and edit its questions.'}</p>
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setPreview(null)}>Close</Button>
              <Button loading={copyingId === preview.id} onClick={() => handleCopy(preview.id)}>
                <Copy size={16} aria-hidden="true" /> Copy to My Quizzes
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
