import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import {
  activitySelect,
  draftToActivity,
  parseActivities,
  type Activity,
} from '@/lib/activities';
import {
  flushPendingActivities,
  readQueue,
  subscribeActivityChanges,
} from '@/lib/activityQueue';
import { activityQuotaBlocked } from '@/lib/activityQuota';
import { useSession } from '@/hooks/useSession';
import { isNetworkFailure } from '@/lib/functionErrorCode';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { supabase } from '@/lib/supabase';
import { FOCUS_FRESH_MS, keepIfSame } from '@/lib/sameData';
import { createSharedQuery } from '@/lib/sharedQuery';
import { withTimeout } from '@/lib/timeout';

const FETCH_LIMIT = 200;
const LOAD_ERROR = 'Não foi possível carregar suas atividades.';

async function fetchRemote(): Promise<Activity[]> {
  if (!supabase) throw new Error('Serviço não configurado.');
  const { data, error } = await withTimeout(
    supabase
      .from('activities')
      .select(activitySelect)
      .order('started_at', { ascending: false })
      .limit(FETCH_LIMIT),
  ).catch(() => {
    throw new Error(OFFLINE_MESSAGE);
  });
  if (error) throw new Error(isNetworkFailure(error) ? OFFLINE_MESSAGE : LOAD_ERROR);
  return parseActivities(data);
}

const remoteQuery = createSharedQuery<Activity[]>(fetchRemote, FOCUS_FRESH_MS);

if (supabase) {
  supabase.auth.onAuthStateChange((event) => {
    if (event !== 'TOKEN_REFRESHED') remoteQuery.invalidate();
  });
}

subscribeActivityChanges(() => {
  remoteQuery.invalidate();
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') remoteQuery.invalidate();
});

interface UseActivities {
  activities: Activity[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  failed: boolean;
  quotaBlocked: boolean;
  load: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function useActivities(): UseActivities {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const key = userId ?? '';
  const [remote, setRemote] = useState<Activity[]>(() => remoteQuery.peek(key) ?? []);
  const [pending, setPending] = useState<Activity[]>([]);
  const [loading, setLoading] = useState<boolean>(() => remoteQuery.peek(key) === undefined);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState<boolean>(false);

  const readPending = useCallback(async (): Promise<void> => {
    const queue = await readQueue();
    if (queue === null) return;
    const mine = queue.filter((draft) => draft.user_id === userId);
    const drafts = mine.map(draftToActivity);
    setPending((previous) => keepIfSame(previous, drafts));
    setQuotaBlocked(mine.length > 0 && activityQuotaBlocked());
  }, [userId]);

  useEffect(
    () =>
      remoteQuery.subscribe((fetchedKey, next) => {
        if (fetchedKey !== key) return;
        setRemote((previous) => keepIfSame(previous, next));
        setError(null);
      }),
    [key],
  );

  const fetchAll = useCallback(async (force: boolean): Promise<void> => {
    if (!force && remoteQuery.isFresh(key)) {
      const cached = remoteQuery.peek(key);
      if (cached !== undefined) setRemote((previous) => keepIfSame(previous, cached));
      return;
    }
    await readPending();
    if (supabase) {
      void flushPendingActivities()
        .then(() => readPending())
        .catch(() => undefined);
    }
    try {
      await remoteQuery.fetch(key, force);
    } catch (failure) {
      if (!supabase) setRemote([]);
      setError(failure instanceof Error ? failure.message : LOAD_ERROR);
    }
  }, [key, readPending]);

  useEffect((): (() => void) => {
    const stopActivities = subscribeActivityChanges(() => {
      void fetchAll(false);
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void fetchAll(false);
    });
    return () => {
      stopActivities();
      subscription.remove();
    };
  }, [fetchAll]);

  const load = useCallback(async (): Promise<void> => {
    try {
      await fetchAll(false);
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  const refresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    try {
      await fetchAll(true);
    } finally {
      setRefreshing(false);
    }
  }, [fetchAll]);

  const activities = useMemo<Activity[]>(() => {
    const remoteIds = new Set(remote.map((activity) => activity.id));
    const unsynced = pending.filter((activity) => !remoteIds.has(activity.id));
    return [...unsynced, ...remote].sort(
      (a, b) => b.startedAt.getTime() - a.startedAt.getTime(),
    );
  }, [remote, pending]);

  return { activities, loading, refreshing, error, failed: error !== null, quotaBlocked, load, refresh };
}
