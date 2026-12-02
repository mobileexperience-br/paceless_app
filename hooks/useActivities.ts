import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { keepIfSame } from '@/lib/sameData';
import { withTimeout } from '@/lib/timeout';

const FETCH_LIMIT = 200;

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
  const [remote, setRemote] = useState<Activity[]>([]);
  const [pending, setPending] = useState<Activity[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaBlocked, setQuotaBlocked] = useState<boolean>(false);
  const requestRef = useRef<number>(0);

  const readPending = useCallback(async (): Promise<void> => {
    const queue = await readQueue();
    if (queue === null) return;
    const mine = queue.filter((draft) => draft.user_id === userId);
    const drafts = mine.map(draftToActivity);
    setPending((previous) => keepIfSame(previous, drafts));
    setQuotaBlocked(mine.length > 0 && activityQuotaBlocked());
  }, [userId]);

  const flushInBackground = useCallback((): void => {
    void flushPendingActivities()
      .then(() => readPending())
      .catch(() => undefined);
  }, [readPending]);

  const fetchAll = useCallback(async (): Promise<void> => {
    requestRef.current += 1;
    const requestId = requestRef.current;
    const isLatest = (): boolean => requestId === requestRef.current;
    await readPending();
    if (!supabase) {
      if (!isLatest()) return;
      setRemote([]);
      setError('Serviço não configurado.');
      return;
    }
    flushInBackground();
    try {
      const { data, error: queryError } = await withTimeout(
        supabase
          .from('activities')
          .select(activitySelect)
          .order('started_at', { ascending: false })
          .limit(FETCH_LIMIT),
      );
      if (!isLatest()) return;
      if (queryError) {
        setError(isNetworkFailure(queryError) ? OFFLINE_MESSAGE : 'Não foi possível carregar suas atividades.');
        return;
      }
      const parsed = parseActivities(data);
      setRemote((previous) => keepIfSame(previous, parsed));
      setError(null);
    } catch {
      if (!isLatest()) return;
      setError(OFFLINE_MESSAGE);
    }
  }, [flushInBackground, readPending]);

  useEffect(
    () =>
      subscribeActivityChanges(() => {
        void fetchAll();
      }),
    [fetchAll],
  );

  const load = useCallback(async (): Promise<void> => {
    try {
      await fetchAll();
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  const refresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    try {
      await fetchAll();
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
