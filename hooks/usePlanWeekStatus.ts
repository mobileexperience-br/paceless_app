import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { clearActivePlanCache } from '@/hooks/useActivePlan';
import { subscribeActivityChanges } from '@/lib/activityQueue';
import { trackOnce } from '@/lib/analytics';
import { isWeeklyGoalCompleted, weeklyGoalKey } from '@/lib/analyticsRules';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { localToday } from '@/lib/planDates';
import { FOCUS_FRESH_MS, keepIfSame } from '@/lib/sameData';
import { createSharedQuery } from '@/lib/sharedQuery';
import { supabase } from '@/lib/supabase';
import {
  advancePlanWeek,
  fetchPlanWeekStatus,
  repeatPlanWeek,
} from '@/lib/planWeekStatus';
import type { PlanWeekStatus } from '@/types/planWeek';

const LOAD_ERROR = OFFLINE_MESSAGE;
const ACTION_ERROR = 'Não foi possível atualizar a semana.';

async function loadWeekStatus(day: string): Promise<PlanWeekStatus | null> {
  const next = await fetchPlanWeekStatus(day);
  if (next !== null && isWeeklyGoalCompleted(next)) {
    void trackOnce(weeklyGoalKey(next), 'weekly_goal_completed', { plan_id: next.userPlanId, week_index: next.currentWeek });
  }
  return next;
}

const weekQuery = createSharedQuery<PlanWeekStatus | null>(loadWeekStatus, FOCUS_FRESH_MS);

if (supabase) {
  supabase.auth.onAuthStateChange((event) => {
    if (event !== 'TOKEN_REFRESHED') weekQuery.invalidate();
  });
}

subscribeActivityChanges(() => {
  weekQuery.invalidate();
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') weekQuery.invalidate();
});

export function clearPlanCaches(): void {
  weekQuery.invalidate();
  clearActivePlanCache();
}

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
  const [status, setStatus] = useState<PlanWeekStatus | null>(() => weekQuery.peek(localToday()) ?? null);
  const [loading, setLoading] = useState<boolean>(() => weekQuery.peek(localToday()) === undefined);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const actingRef = useRef<boolean>(false);

  useEffect(
    () =>
      weekQuery.subscribe((key, next) => {
        if (key !== localToday()) return;
        setStatus((previous) => keepIfSame(previous, next));
        setError(null);
        setLoading(false);
      }),
    [],
  );

  const load = useCallback(async (force: boolean): Promise<void> => {
    try {
      await weekQuery.fetch(localToday(), force);
    } catch {
      setError(LOAD_ERROR);
    } finally {
      setLoading(false);
    }
  }, []);

  const reload = useCallback((): Promise<void> => load(true), [load]);

  const runAction = useCallback(
    async (action: (today: string) => Promise<PlanWeekStatus | null>): Promise<void> => {
      if (actingRef.current) return;
      actingRef.current = true;
      setBusy(true);
      try {
        weekQuery.invalidate();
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
      const cached = weekQuery.peek(localToday());
      if (cached !== undefined) setStatus((previous) => keepIfSame(previous, cached));
      void load(false);
    }, [load]),
  );

  useEffect((): (() => void) => {
    const stopActivities = subscribeActivityChanges(() => {
      void load(false);
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load(false);
    });
    return () => {
      stopActivities();
      subscription.remove();
    };
  }, [load]);

  return { status, loading, busy, error, advance, repeat, reload };
}
