import { useCallback, useEffect, useState } from 'react';

import { formatElapsed } from '@/lib/elapsed';

export { formatElapsed };

const TICK_MS = 250;

export interface StopwatchState {
  accumulatedMs: number;
  startedAt: number | null;
}

interface Stopwatch {
  state: StopwatchState;
  elapsedMs: number;
  formatted: string;
  running: boolean;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
}

const initialState: StopwatchState = { accumulatedMs: 0, startedAt: null };

export function useStopwatch(initial: StopwatchState = initialState): Stopwatch {
  const [state, setState] = useState<StopwatchState>(initial);
  const [now, setNow] = useState<number>(() => Date.now());
  const running = state.startedAt !== null;

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval((): void => { setNow(Date.now()); }, TICK_MS);
    return (): void => { clearInterval(id); };
  }, [running]);

  const start = useCallback((): void => {
    setState((prev) =>
      prev.startedAt === null ? { ...prev, startedAt: Date.now() } : prev,
    );
  }, []);

  const pause = useCallback((): void => {
    setState((prev) =>
      prev.startedAt === null
        ? prev
        : {
            accumulatedMs: prev.accumulatedMs + (Date.now() - prev.startedAt),
            startedAt: null,
          },
    );
  }, []);

  const reset = useCallback((): void => {
    setState(initialState);
  }, []);

  const elapsedMs =
    state.accumulatedMs + (state.startedAt === null ? 0 : Math.max(0, now - state.startedAt));

  return {
    state,
    elapsedMs,
    formatted: formatElapsed(elapsedMs),
    running,
    start,
    pause,
    resume: start,
    reset,
  };
}
