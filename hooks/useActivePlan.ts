import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { subscribeActivityChanges } from '@/lib/activityQueue';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { fetchActivePlan } from '@/lib/planQueries';
import { isFresh, keepIfSame } from '@/lib/sameData';
import { withTimeout } from '@/lib/timeout';
import type { ActivePlan } from '@/types/training';
import { supabase } from '@/lib/supabase';

const LOAD_ERROR = OFFLINE_MESSAGE;
const NOT_CONFIGURED = 'Serviço não configurado.';

interface PlanCache {
  userId: string;
  plan: ActivePlan | null;
}

let cache: PlanCache | null = null;
let lastUserId: string | null = null;
let fetchedAt = 0;

function currentCache(): PlanCache | null {
  return cache !== null && cache.userId === lastUserId ? cache : null;
}

function handleAuthChange(event: AuthChangeEvent, session: Session | null): void {
  const userId = session?.user.id ?? null;
  if (event === 'SIGNED_OUT' || userId !== lastUserId || userId !== (cache?.userId ?? null)) {
    cache = null;
    fetchedAt = 0;
  }
  lastUserId = userId;
}

if (supabase) {
  supabase.auth.onAuthStateChange(handleAuthChange);
}

export function clearActivePlanCache(): void {
  cache = null;
  fetchedAt = 0;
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
  const [plan, setPlan] = useState<ActivePlan | null>(() => currentCache()?.plan ?? null);
  const [loading, setLoading] = useState<boolean>(() => currentCache() === null);
  const [error, setError] = useState<string | null>(null);

  const requestRef = useRef<number>(0);

  const reload = useCallback(async (): Promise<ActivePlan | null> => {
    if (!supabase) {
      setError(NOT_CONFIGURED);
      setLoading(false);
      return null;
    }
    requestRef.current += 1;
    const requestId = requestRef.current;
    const isLatest = (): boolean => requestId === requestRef.current;
    try {
      const userId = (await withTimeout(supabase.auth.getSession())).data.session?.user.id ?? null;
      const next = await withTimeout(fetchActivePlan());
      if (!isLatest()) return next;
      cache = userId ? { userId, plan: next } : null;
      fetchedAt = cache ? Date.now() : 0;
      setPlan((previous) => keepIfSame(previous, next));
      setError(null);
      return next;
    } catch {
      if (!isLatest()) return null;
      if (cache === null) {
        setPlan(null);
      }
      setError(LOAD_ERROR);
      return null;
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback((): void => {
      if (!live) return;
      const fresh = currentCache();
      if (fresh !== null && isFresh(fetchedAt)) {
        setPlan((previous) => keepIfSame(previous, fresh.plan));
        setLoading(false);
        return;
      }
      void reload();
    }, [live, reload]),
  );

  useEffect((): (() => void) | undefined => {
    if (!live) return undefined;
    return subscribeActivityChanges(() => {
      void reload();
    });
  }, [live, reload]);

  useEffect((): (() => void) | undefined => {
    if (!live) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    return () => {
      subscription.remove();
    };
  }, [live, reload]);

  return { plan, loading, error, reload };
}
