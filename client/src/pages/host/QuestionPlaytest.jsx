import { useEffect, useRef, useState } from 'react';
import { Check, Clock3, Play, RotateCcw, Zap } from 'lucide-react';
import AnswerButton from '../../components/game/AnswerButton.jsx';
import Button from '../../components/common/Button.jsx';
import ArcadeMascot from '../../components/game/ArcadeMascot.jsx';
import './QuestionPlaytest.css';

const typeLabels = {
  MCQ: 'Single choice',
  TRUE_FALSE: 'True or false',
  MULTI: 'Multiple choice',
  TYPE_ANSWER: 'Short answer',
  POLL: 'Poll'
};

const normalize = text => text.trim().toLowerCase().replace(/\s+/g, ' ');

function checkAnswer(question, selected, answer) {
  if (question.type === 'POLL') return 'vote';
  if (question.type === 'TYPE_ANSWER') {
    return question.acceptedAnswers.some(value => normalize(value) === normalize(answer)) ? 'correct' : 'incorrect';
  }
  const hits = question.options.filter(option => option.isCorrect && selected.includes(option.id)).length;
  const total = question.options.filter(option => option.isCorrect).length;
  const misses = selected.length - hits;
  if (hits === total && misses === 0) return 'correct';
  if (question.type === 'MULTI' && hits > misses) return 'partial';
  return 'incorrect';
}

const results = {
  correct: ['Correct!', 'An answer like this earns points in the live game.'],
  partial: ['Partial credit', 'Correct choices can earn partial credit. Incorrect choices reduce it.'],
  incorrect: ['Not quite', 'Check the answer key, then try the question again.'],
  vote: ['Vote recorded', 'This poll has no correct answer or points.'],
  timeout: ['Time’s up', 'The clock ran out before an answer was submitted.']
};

export default function QuestionPlaytest({ question, validationError }) {
  const duration = question.timeLimitSec;
  const [deadline, setDeadline] = useState(null);
  const [remaining, setRemaining] = useState(duration);
  const [selected, setSelected] = useState([]);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const boardHeading = useRef(null);
  const resultHeading = useRef(null);
  const playing = deadline !== null && result === null;
  const multi = question.type === 'MULTI';
  const shortAnswer = question.type === 'TYPE_ANSWER';
  const poll = question.type === 'POLL';
  const answerKey = shortAnswer
    ? question.acceptedAnswers.filter(value => value.trim()).join(' / ')
    : question.options.filter(option => option.isCorrect).map(option => option.text).join(', ');

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setResult(previous => previous ?? 'timeout');
    }, 120);
    return () => clearInterval(timer);
  }, [deadline, playing]);

  useEffect(() => {
    if (result) resultHeading.current?.focus();
    else if (playing) boardHeading.current?.focus();
  }, [playing, result]);

  function start() {
    setSelected([]);
    setAnswer('');
    setResult(null);
    setRemaining(duration);
    setDeadline(Date.now() + duration * 1000);
  }

  function submit(choices = selected) {
    if (!playing) return;
    if (Date.now() >= deadline) {
      setRemaining(0);
      setResult('timeout');
      return;
    }
    setResult(checkAnswer(question, choices, answer));
  }

  function choose(id) {
    if (multi) {
      setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]);
    } else {
      setSelected([id]);
      submit([id]);
    }
  }

  if (validationError) {
    return (
      <div className="playtest-board playtest-board-idle">
        <h3>Finish the question first</h3>
        <p>{validationError}</p>
      </div>
    );
  }

  return (
    <div className="playtest">
      <div className="playtest-board">
        <div className="playtest-board-meta">
          <span><Zap size={16} aria-hidden="true" /> {typeLabels[question.type]}</span>
          <span role="timer" aria-label={`${remaining} seconds remaining`}><Clock3 size={16} aria-hidden="true" /> {remaining}s</span>
        </div>
        <div className="playtest-meter" aria-hidden="true" data-low={remaining <= 5}>
          <span style={{ width: `${remaining / duration * 100}%` }} />
        </div>
        <h3 ref={boardHeading} tabIndex={-1}>{question.text}</h3>
        {question.imageUrl?.trim() && <img className="playtest-image" src={question.imageUrl.trim()} alt="Question illustration" />}
        {playing && (shortAnswer ? (
          <form className="playtest-short-answer" onSubmit={event => { event.preventDefault(); submit(); }}>
            <label htmlFor="playtest-answer">Your answer</label>
            <input id="playtest-answer" value={answer} onChange={event => setAnswer(event.target.value)} maxLength={200} autoComplete="off" />
            <Button type="submit" disabled={!answer.trim()}>Submit answer</Button>
          </form>
        ) : (
          <>
            {multi && <p className="playtest-hint">Select every answer you think is correct.</p>}
            <div className="playtest-options">
              {question.options.map((option, index) => (
                <AnswerButton key={option.id} index={index} text={option.text} selected={selected.includes(option.id)} onClick={() => choose(option.id)} />
              ))}
            </div>
            {multi && <Button type="button" disabled={selected.length === 0} onClick={() => submit()}>Submit answers</Button>}
          </>
        ))}
        {deadline === null && (
          <div className="playtest-actions">
            <Button onClick={start}><Play size={16} aria-hidden="true" /> Start timer</Button>
          </div>
        )}
      </div>
      {!result ? (
        <p className="playtest-note">Practice runs here stay in the editor. They don’t affect live scores.</p>
      ) : (
        <div className="playtest-result" data-result={result}>
          <ArcadeMascot character={result === 'correct' || poll ? 'zip' : 'pip'} mood={result === 'correct' || poll ? 'cheer' : 'think'} className="playtest-mascot" />
          <div role="status">
            <h3 ref={resultHeading} tabIndex={-1}>{result === 'correct' && <Check size={21} aria-hidden="true" />}{results[result][0]}</h3>
            <p>{(result === 'correct' || result === 'partial') && question.pointsMultiplier === 0 ? 'This question is set to 0× points.' : results[result][1]}</p>
            {!poll && <p><strong>{shortAnswer ? 'Accepted answers' : 'Answer key'}:</strong> {answerKey}</p>}
          </div>
          <Button variant="secondary" size="sm" onClick={start}><RotateCcw size={16} aria-hidden="true" /> Play again</Button>
        </div>
      )}
    </div>
  );
}
