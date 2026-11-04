import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { clearActivePlanCache } from '@/hooks/useActivePlan';
import { trackOnce } from '@/lib/analytics';
import { isWeeklyGoalCompleted, weeklyGoalKey } from '@/lib/analyticsRules';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { localToday } from '@/lib/planDates';
import {
  advancePlanWeek,
  fetchPlanWeekStatus,
  repeatPlanWeek,
} from '@/lib/planWeekStatus';
import type { PlanWeekStatus } from '@/types/planWeek';

const LOAD_ERROR = OFFLINE_MESSAGE;
const ACTION_ERROR = 'Não foi possível atualizar a semana.';

export interface UsePlanWeekStatus {
  status: PlanWeekStatus | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  advance: () => Promise<void>;
  repeat: () => Promise<void>;
  reload: () => Promise<void>;
}

export function usePlanWeekStatus(): UsePlanWeekStatus {
  const [status, setStatus] = useState<PlanWeekStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef<number>(0);
  const actingRef = useRef<boolean>(false);

  const reload = useCallback(async (): Promise<void> => {
    requestRef.current += 1;
    const requestId = requestRef.current;
    const isLatest = (): boolean => requestId === requestRef.current;
    try {
      const next = await fetchPlanWeekStatus(localToday());
      if (!isLatest()) return;
      if (next !== null && isWeeklyGoalCompleted(next)) {
        void trackOnce(weeklyGoalKey(next), 'weekly_goal_completed', { plan_id: next.userPlanId, week_index: next.currentWeek });
      }
      setStatus(next);
      setError(null);
    } catch {
      if (isLatest()) setError(LOAD_ERROR);
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, []);

  const runAction = useCallback(
    async (action: (today: string) => Promise<PlanWeekStatus | null>): Promise<void> => {
      if (actingRef.current) return;
      actingRef.current = true;
      setBusy(true);
      try {
        setStatus(await action(localToday()));
        setError(null);
        clearActivePlanCache();
        await reload();
      } catch {
        setError(ACTION_ERROR);
      } finally {
        actingRef.current = false;
        setBusy(false);
      }
    },
    [reload],
  );

  const advance = useCallback((): Promise<void> => runAction(advancePlanWeek), [runAction]);
  const repeat = useCallback((): Promise<void> => runAction(repeatPlanWeek), [runAction]);

  useFocusEffect(
    useCallback((): void => {
      void reload();
    }, [reload]),
  );

  useEffect((): (() => void) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    return () => {
      subscription.remove();
    };
  }, [reload]);

  return { status, loading, busy, error, advance, repeat, reload };
}
