import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { subscribeActivityChanges } from '@/lib/activityQueue';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { fetchActivePlan } from '@/lib/planQueries';
import { FOCUS_FRESH_MS, keepIfSame } from '@/lib/sameData';
import { createSharedQuery } from '@/lib/sharedQuery';
import { withTimeout } from '@/lib/timeout';
import type { ActivePlan } from '@/types/training';
import { supabase } from '@/lib/supabase';

const LOAD_ERROR = OFFLINE_MESSAGE;
const NOT_CONFIGURED = 'Serviço não configurado.';
const PLAN_KEY = 'active';

const planQuery = createSharedQuery<ActivePlan | null>(() => withTimeout(fetchActivePlan()), FOCUS_FRESH_MS);

if (supabase) {
  supabase.auth.onAuthStateChange((event) => {
    if (event !== 'TOKEN_REFRESHED') planQuery.invalidate();
  });
}

subscribeActivityChanges(() => {
  planQuery.invalidate();
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') planQuery.invalidate();
});

export function clearActivePlanCache(): void {
  planQuery.invalidate();
}

export interface UseActivePlan {
  plan: ActivePlan | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<ActivePlan | null>;
}

interface UseActivePlanOptions {
  live?: boolean;
}

export function useActivePlan({ live = true }: UseActivePlanOptions = {}): UseActivePlan {
  const [plan, setPlan] = useState<ActivePlan | null>(() => planQuery.peek(PLAN_KEY) ?? null);
  const [loading, setLoading] = useState<boolean>(() => planQuery.peek(PLAN_KEY) === undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      planQuery.subscribe((_key, next) => {
        setPlan((previous) => keepIfSame(previous, next));
        setError(null);
        setLoading(false);
      }),
    [],
  );

  const load = useCallback(async (force: boolean): Promise<ActivePlan | null> => {
    if (!supabase) {
      setError(NOT_CONFIGURED);
      setLoading(false);
      return null;
    }
    try {
      return await planQuery.fetch(PLAN_KEY, force);
    } catch {
      if (planQuery.peek(PLAN_KEY) === undefined) setPlan(null);
      setError(LOAD_ERROR);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const reload = useCallback((): Promise<ActivePlan | null> => load(true), [load]);

  useFocusEffect(
    useCallback((): void => {
      if (!live) return;
      const cached = planQuery.peek(PLAN_KEY);
      if (cached !== undefined) setPlan((previous) => keepIfSame(previous, cached));
      void load(false);
    }, [live, load]),
  );

  useEffect((): (() => void) | undefined => {
    if (!live) return undefined;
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
  }, [live, load]);

  return { plan, loading, error, reload };
}
