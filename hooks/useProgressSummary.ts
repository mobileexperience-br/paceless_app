import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { subscribeActivityChanges } from '@/lib/activityQueue';
import { localToday } from '@/lib/planDates';
import { fetchProgressSummary } from '@/lib/progressSummary';
import type { ProgressSummary } from '@/types/progress';

export interface UseProgressSummary {
  summary: ProgressSummary | null;
  error: boolean;
  reload: () => Promise<void>;
}

export function useProgressSummary(): UseProgressSummary {
  const [summary, setSummary] = useState<ProgressSummary | null>(null);
  const [error, setError] = useState<boolean>(false);

  const requestRef = useRef<number>(0);

  const reload = useCallback(async (): Promise<void> => {
    requestRef.current += 1;
    const requestId = requestRef.current;
    const isLatest = (): boolean => requestId === requestRef.current;
    try {
      const next = await fetchProgressSummary(localToday());
      if (!isLatest()) return;
      setSummary(next);
      setError(false);
    } catch {
      if (isLatest()) setError(true);
    }
  }, []);

  useEffect(
    () =>
      subscribeActivityChanges(() => {
        void reload();
      }),
    [reload],
  );

  useFocusEffect(
    useCallback((): void => {
      void reload();
    }, [reload]),
  );

  return { summary, error, reload };
}
