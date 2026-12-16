import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AnswerButton from '../components/game/AnswerButton.jsx';
import TimerRing from '../components/game/TimerRing.jsx';
import ProjectorModeToggle, {
  getProjectorOnlyPreference,
  setProjectorOnlyPreference
} from '../components/game/ProjectorModeToggle.jsx';
import Landing from '../pages/Landing.jsx';
import Join from '../pages/Join.jsx';
import Login from '../pages/Login.jsx';
import Register from '../pages/Register.jsx';
import Quizzes from '../pages/host/Quizzes.jsx';
import { AuthContext } from '../contexts/AuthContext.jsx';
import { gameService } from '../services/gameService.js';
import { quizService } from '../services/quizService.js';

function renderWithProviders(ui, { initialEntries = ['/'] } = {}) {
  const authValue = {
    user: null,
    token: null,
    loading: false,
    isAuthenticated: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn()
  };

  return render(
    <StrictMode>
      <AuthContext.Provider value={authValue}>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </StrictMode>
  );
}

describe('QuizBlitz Frontend Components & Flows', () => {
  it('renders AnswerButton with shape + color and invokes click handler', () => {
    const onClick = vi.fn();
    render(<AnswerButton index={0} text="Mars" onClick={onClick} />);
    expect(screen.getByText('▲')).toBeInTheDocument();
    expect(screen.getByText('Mars')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders TimerRing countdown seconds rounded up', () => {
    render(<TimerRing timeLimitSec={20} remainingMs={14200} />);
    expect(screen.getByText('15s')).toBeInTheDocument();
  });

  it('validates 6-digit PIN entry on Landing page', () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/join/:pin" element={<Join />} />
      </Routes>
    );

    const input = screen.getByLabelText('6-digit Game PIN');
    fireEvent.change(input, { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /join game/i }));
    expect(screen.getByText(/6-digit game pin/i)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '482913' } });
    fireEvent.click(screen.getByRole('button', { name: /join game/i }));
    expect(screen.getByText(/pick your nickname/i)).toBeInTheDocument();
  });

  it('validates nickname length on Join page', () => {
    renderWithProviders(
      <Routes>
        <Route path="/join/:pin" element={<Join />} />
      </Routes>,
      { initialEntries: ['/join/482913'] }
    );

    const nicknameInput = screen.getByLabelText('Nickname');
    fireEvent.change(nicknameInput, { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: /enter arena/i }));
    expect(screen.getByText(/2 to 15 characters/i)).toBeInTheDocument();
  });

  it('fills the nickname from an available suggestion after a conflict', async () => {
    const join = vi.spyOn(gameService, 'join').mockRejectedValueOnce({
      code: 'NICKNAME_TAKEN', details: { suggestions: ['Aarav-2'] }
    });
    try {
      renderWithProviders(
        <Routes><Route path="/join/:pin" element={<Join />} /></Routes>,
        { initialEntries: ['/join/482913'] }
      );
      const input = screen.getByLabelText('Nickname');
      fireEvent.change(input, { target: { value: 'Aarav' } });
      fireEvent.click(screen.getByRole('button', { name: /enter arena/i }));
      fireEvent.click(await screen.findByRole('button', { name: 'Aarav-2' }));
      expect(input).toHaveValue('Aarav-2');
      expect(screen.queryByText(/already taken/i)).not.toBeInTheDocument();
    } finally {
      join.mockRestore();
    }
  });

  it('renders Login cleanly in StrictMode without console errors or duplicate DOM IDs', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
      </Routes>,
      { initialEntries: ['/login'] }
    );

    const ids = [...container.querySelectorAll('[id]')].map(el => el.getAttribute('id'));
    expect(new Set(ids).size).toBe(ids.length);

    fireEvent.click(screen.getByRole('button', { name: /^login$/i }));
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('renders Register cleanly in StrictMode without console errors or duplicate DOM IDs', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = renderWithProviders(
      <Routes>
        <Route path="/register" element={<Register />} />
      </Routes>,
      { initialEntries: ['/register'] }
    );

    const ids = [...container.querySelectorAll('[id]')].map(el => el.getAttribute('id'));
    expect(new Set(ids).size).toBe(ids.length);

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText(/name must be between 1 and 80 characters/i)).toBeInTheDocument();
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('toggles ProjectorModeToggle and launches quizzes with host-selected mode', async () => {
    setProjectorOnlyPreference(true);
    expect(getProjectorOnlyPreference()).toBe(true);

    const listSpy = vi.spyOn(quizService, 'list').mockResolvedValue({
      items: [{ _id: 'quiz-123', title: 'Solar Quiz', questionCount: 2, visibility: 'PRIVATE' }],
      page: 1,
      totalPages: 1,
      total: 1
    });
    const launchSpy = vi.spyOn(gameService, 'launch').mockResolvedValue({ gameId: 'game-123', pin: '123456' });

    try {
      renderWithProviders(
        <Routes>
          <Route path="/host/quizzes" element={<Quizzes />} />
          <Route path="/host/game/:gameId" element={<div>Host Room</div>} />
        </Routes>,
        { initialEntries: ['/host/quizzes'] }
      );

      const toggle = await screen.findByRole('switch', { name: /question display mode/i });
      expect(toggle).toHaveAttribute('aria-checked', 'true');
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-checked', 'false');
      expect(getProjectorOnlyPreference()).toBe(false);

      fireEvent.click(await screen.findByRole('button', { name: /host live/i }));
      expect(await screen.findByText('Host Room')).toBeInTheDocument();
      expect(launchSpy).toHaveBeenCalledWith('quiz-123', expect.any(String), { projectorOnly: false });
    } finally {
      listSpy.mockRestore();
      launchSpy.mockRestore();
      setProjectorOnlyPreference(true);
    }
  });

  it('ProjectorModeToggle calls onChange with toggled boolean', () => {
    const onChange = vi.fn();
    render(<ProjectorModeToggle value={true} onChange={onChange} />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(false);
  });
});
