import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AnswerButton from '../components/game/AnswerButton.jsx';
import TimerRing from '../components/game/TimerRing.jsx';
import Landing from '../pages/Landing.jsx';
import Join from '../pages/Join.jsx';
import { AuthContext } from '../contexts/AuthContext.jsx';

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
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </AuthContext.Provider>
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
});
