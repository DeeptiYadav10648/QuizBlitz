import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import QuestionEditor from '../components/builder/QuestionEditor.jsx';
import AIGenerateDrawer from '../components/builder/AIGenerateDrawer.jsx';

const quizService = vi.hoisted(() => ({
  generateAI: vi.fn(),
  regenerateAI: vi.fn(),
  uploadImage: vi.fn()
}));

vi.mock('../services/quizService.js', () => ({ quizService }));
vi.mock('react-hot-toast', () => {
  const toast = vi.fn();
  toast.success = vi.fn();
  toast.error = vi.fn();
  return { default: toast };
});

const mcq = {
  _uid: 'q1',
  type: 'MCQ',
  text: 'What is 2 + 2?',
  imageUrl: '',
  options: [
    { id: 'a', text: '4', isCorrect: true },
    { id: 'b', text: '3', isCorrect: false }
  ],
  acceptedAnswers: [],
  timeLimitSec: 20,
  pointsMultiplier: 1
};

describe('Team B builder components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('edits option text and marks a single correct MCQ answer', () => {
    const onChange = vi.fn();
    render(<QuestionEditor question={mcq} onChange={onChange} validationError={null} />);

    fireEvent.change(screen.getByDisplayValue('4'), { target: { value: 'Four' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
      options: [
        { id: 'a', text: 'Four', isCorrect: true },
        { id: 'b', text: '3', isCorrect: false }
      ]
    }));

    onChange.mockClear();
    fireEvent.click(screen.getAllByTitle('Toggle correct answer')[1]);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
      options: [
        { id: 'a', text: '4', isCorrect: false },
        { id: 'b', text: '3', isCorrect: true }
      ]
    }));
  });

  it('adds a short-text accepted answer variant', () => {
    const onChange = vi.fn();
    const shortAnswer = {
      ...mcq,
      type: 'TYPE_ANSWER',
      options: [],
      acceptedAnswers: ['four']
    };
    render(<QuestionEditor question={shortAnswer} onChange={onChange} validationError={null} />);

    fireEvent.change(screen.getByDisplayValue('four'), { target: { value: '4' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ acceptedAnswers: ['4'] }));

    onChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /add variant/i }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ acceptedAnswers: ['four', ''] }));
  });

  it('generates AI drafts, approves all, and closes the drawer', async () => {
    const draft = {
      type: 'MCQ',
      text: 'Which planet is closest to the Sun?',
      options: [
        { id: 'a', text: 'Mercury', isCorrect: true },
        { id: 'b', text: 'Venus', isCorrect: false }
      ],
      acceptedAnswers: [],
      timeLimitSec: 20,
      pointsMultiplier: 1
    };
    quizService.generateAI.mockResolvedValueOnce({
      jobId: 'job-1',
      draftQuestions: [draft],
      requestedCount: 1,
      returnedCount: 1,
      partial: false
    });
    const onApprove = vi.fn();
    const onClose = vi.fn();

    render(<AIGenerateDrawer open onClose={onClose} onApproveQuestions={onApprove} />);
    fireEvent.change(screen.getByPlaceholderText(/operating systems/i), {
      target: { value: 'Solar system' }
    });
    fireEvent.click(screen.getByRole('button', { name: /generate drafts/i }));

    expect(await screen.findByText('Review Drafts (1)')).toBeInTheDocument();
    expect(screen.getByText('Which planet is closest to the Sun?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /approve all/i }));
    expect(onApprove).toHaveBeenCalledWith([draft]);
    expect(onClose).toHaveBeenCalled();
  });

  it('regenerates a single AI draft in place', async () => {
    const original = { ...mcq, text: 'Original generated question?' };
    const replacement = { ...mcq, text: 'Fresh replacement question?' };
    quizService.generateAI.mockResolvedValueOnce({
      jobId: 'job-3',
      draftQuestions: [original],
      requestedCount: 1,
      returnedCount: 1,
      partial: false
    });
    quizService.regenerateAI.mockResolvedValueOnce({
      jobId: 'job-3',
      questionIndex: 0,
      draftQuestion: replacement
    });

    render(<AIGenerateDrawer open onClose={vi.fn()} onApproveQuestions={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/operating systems/i), {
      target: { value: 'Solar system' }
    });
    fireEvent.click(screen.getByRole('button', { name: /generate drafts/i }));

    expect(await screen.findByText('Original generated question?')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Regenerate question'));

    expect(await screen.findByText('Fresh replacement question?')).toBeInTheDocument();
    expect(screen.queryByText('Original generated question?')).not.toBeInTheDocument();
    expect(quizService.regenerateAI).toHaveBeenCalledWith('job-3', 0, 'MCQ');
  });

  it('keeps the server draft index after approving an earlier draft', async () => {
    const first = { ...mcq, text: 'First draft' };
    const second = { ...mcq, text: 'Second draft' };
    quizService.generateAI.mockResolvedValueOnce({
      jobId: 'job-4',
      draftQuestions: [first, second],
      requestedCount: 2,
      returnedCount: 2,
      partial: false
    });
    quizService.regenerateAI.mockResolvedValueOnce({
      jobId: 'job-4',
      questionIndex: 1,
      draftQuestion: { ...second, text: 'Second replaced' }
    });

    render(<AIGenerateDrawer open onClose={vi.fn()} onApproveQuestions={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/operating systems/i), {
      target: { value: 'Solar system' }
    });
    fireEvent.click(screen.getByRole('button', { name: /generate drafts/i }));

    expect(await screen.findByText('First draft')).toBeInTheDocument();
    fireEvent.click(screen.getAllByTitle('Approve and add')[0]);
    expect(screen.queryByText('First draft')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Regenerate question'));
    expect(await screen.findByText('Second replaced')).toBeInTheDocument();
    expect(quizService.regenerateAI).toHaveBeenCalledWith('job-4', 1, 'MCQ');
  });

  it('shows a warning when the AI returns fewer drafts than requested', async () => {
    quizService.generateAI.mockResolvedValueOnce({
      jobId: 'job-2',
      draftQuestions: [{ ...mcq, text: 'Only draft' }],
      requestedCount: 3,
      returnedCount: 1,
      partial: true
    });
    const toast = (await import('react-hot-toast')).default;

    render(<AIGenerateDrawer open onClose={vi.fn()} onApproveQuestions={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/operating systems/i), {
      target: { value: 'Solar system' }
    });
    fireEvent.click(screen.getByRole('button', { name: /generate drafts/i }));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        'Only 1 of 3 requested drafts passed validation.',
        expect.objectContaining({ icon: '⚠️' })
      );
    });
  });

  it('validates oversized PDFs and uploads valid PDFs via generateAI', async () => {
    quizService.generateAI.mockResolvedValueOnce({
      jobId: 'job-pdf',
      draftQuestions: [{ ...mcq, text: 'Generated from PDF?' }],
      requestedCount: 1,
      returnedCount: 1,
      partial: false
    });

    const { container } = render(
      <AIGenerateDrawer open onClose={vi.fn()} onApproveQuestions={vi.fn()} />
    );
    fireEvent.click(screen.getByRole('button', { name: /upload pdf/i }));

    const fileInput = container.querySelector('input[type="file"]');
    const hugePdf = new File([new Uint8Array(11 * 1024 * 1024)], 'huge.pdf', {
      type: 'application/pdf'
    });
    fireEvent.change(fileInput, { target: { files: [hugePdf] } });
    expect(await screen.findByText('PDF must be 10 MB or smaller.')).toBeInTheDocument();
    expect(quizService.generateAI).not.toHaveBeenCalled();

    const validPdf = new File(['%PDF-1.4\nhello world'], 'notes.pdf', {
      type: 'application/pdf'
    });
    fireEvent.change(fileInput, { target: { files: [validPdf] } });
    fireEvent.click(screen.getByRole('button', { name: /generate drafts/i }));

    expect(await screen.findByText('Generated from PDF?')).toBeInTheDocument();
    expect(quizService.generateAI).toHaveBeenCalledWith(
      expect.objectContaining({ pdfFile: validPdf, topic: undefined })
    );
  });
});
