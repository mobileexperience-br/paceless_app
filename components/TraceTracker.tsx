import { useEffect } from 'react';
import { useSegments } from 'expo-router';
import { installTraceErrorHandler } from '@/lib/trace/errorHandler';
import { setTracePushListener, traceEvent } from '@/lib/trace/trace';
import { startTraceFlush } from '@/lib/trace/traceFlush';
import { loadTraceStorage, scheduleTracePersist } from '@/lib/trace/traceStorage';

export function TraceTracker(): null {
  const segments = useSegments();
  const route = `/${segments.filter((segment) => !segment.startsWith('(')).join('/')}`;

  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    installTraceErrorHandler();
    setTracePushListener(scheduleTracePersist);
    void loadTraceStorage().then(() => {
      if (cancelled) return;
      traceEvent('lifecycle', 'app.start');
      stop = startTraceFlush();
    });
    return (): void => {
      cancelled = true;
      setTracePushListener(null);
      stop?.();
    };
  }, []);

  useEffect(() => {
    traceEvent('nav', 'nav.screen', { screen: route });
  }, [route]);

  return null;
}
