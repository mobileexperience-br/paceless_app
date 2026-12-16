import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { readQueue } from '@/lib/activityQueue';
import {
  activityDetailSelect,
  draftToDetail,
  parseActivityDetail,
  type ActivityDetail,
} from '@/lib/activityDetail/parse';
import type { HeartRateSample } from '@/lib/heartRate/heartRateStats.ts';
import { activitySampleSelect, heartRateSamples, parseActivitySamples, type ActivitySample } from '@/lib/activityDetail/samples';
import { fetchAllPages } from '@/lib/activityDetail/pages';
import { isNetworkFailure } from '@/lib/functionErrorCode';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

const LOAD_ERROR = 'Não foi possível carregar esta atividade.';

interface Loaded {
  detail: ActivityDetail | null;
  samples: HeartRateSample[];
  streams: ActivitySample[];
}

interface UseActivityDetail extends Loaded {
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

async function fetchSamples(id: string): Promise<ActivitySample[]> {
  if (!supabase) return [];
  const client = supabase;
  const rows = await fetchAllPages(async (from, to) => {
    const { data, error } = await withTimeout(
      client
        .from('activity_samples')
        .select(activitySampleSelect)
        .eq('activity_id', id)
        .order('t_offset_s')
        .range(from, to),
    );
    if (error) throw error;
    return data;
  });
  return parseActivitySamples(rows);
}

async function fetchDetail(id: string): Promise<Loaded> {
  const queued = (await readQueue())?.find((draft) => draft.id === id);
  if (queued) return { detail: draftToDetail(queued), samples: [], streams: [] };
  if (!supabase) throw new Error(LOAD_ERROR);
  const { data, error } = await withTimeout(
    supabase.from('activities').select(activityDetailSelect).eq('id', id).maybeSingle(),
  ).catch(() => {
    throw new Error(OFFLINE_MESSAGE);
  });
  if (error) throw new Error(isNetworkFailure(error) ? OFFLINE_MESSAGE : LOAD_ERROR);
  const detail = parseActivityDetail(data);
  const streams = detail === null ? [] : await fetchSamples(id).catch((): ActivitySample[] => []);
  return { detail, samples: heartRateSamples(streams), streams };
}

export function useActivityDetail(id: string | undefined): UseActivityDetail {
  const [loaded, setLoaded] = useState<Loaded>({ detail: null, samples: [], streams: [] });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (): Promise<void> => {
    try {
      const next = id === undefined ? { detail: null, samples: [], streams: [] } : await fetchDetail(id);
      setLoaded(next);
      setError(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : LOAD_ERROR);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback((): void => {
      void reload();
    }, [reload]),
  );

  return { ...loaded, loading, error, reload };
}
