import { useEffect, useState } from 'react';

export function useCountdown({ deadlineAt, paused, pausedRemainingMs, serverOffsetMs = 0 }) {
  const [remainingMs, setRemainingMs] = useState(() => {
    if (paused && typeof pausedRemainingMs === 'number') return Math.max(0, pausedRemainingMs);
    if (!deadlineAt) return 0;
    return Math.max(0, deadlineAt - (Date.now() + serverOffsetMs));
  });

  useEffect(() => {
    if (paused) {
      if (typeof pausedRemainingMs === 'number') {
        setRemainingMs(Math.max(0, pausedRemainingMs));
      }
      return undefined;
    }
    if (!deadlineAt) {
      setRemainingMs(0);
      return undefined;
    }
    const tick = () => {
      setRemainingMs(Math.max(0, deadlineAt - (Date.now() + serverOffsetMs)));
    };
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [deadlineAt, paused, pausedRemainingMs, serverOffsetMs]);

  return {
    remainingMs,
    remainingSec: Math.ceil(remainingMs / 1000)
  };
}
