import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { CorraApiError } from '@/lib/corraApi';
import { corraErrorMessage } from '@/lib/corraCopy';
import { corraJuntoEnabled } from '@/lib/featureFlags';

export interface CorraLoad<T> {
  data: T;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function messageOf(error: unknown): string {
  return corraErrorMessage(error instanceof CorraApiError ? error.code : null);
}

export function useCorraLoad<T>(load: (() => Promise<T>) | null, initial: T): CorraLoad<T> {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState<boolean>(corraJuntoEnabled && load !== null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<number>(0);
  const loaded = useRef<boolean>(false);

  const reload = useCallback(async (): Promise<void> => {
    if (!corraJuntoEnabled || load === null) {
      setLoading(false);
      return;
    }
    request.current += 1;
    const current = request.current;
    if (!loaded.current) setLoading(true);
    try {
      const next = await load();
      if (current !== request.current) return;
      setData(next);
      setError(null);
      loaded.current = true;
    } catch (caught) {
      if (current === request.current) setError(messageOf(caught));
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [load]);

  const refresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  useFocusEffect(
    useCallback((): void => {
      void reload();
    }, [reload]),
  );

  return { data, loading, refreshing, error, reload, refresh };
}

export function useCorraAction(): {
  busy: boolean;
  run: <T>(action: () => Promise<T>) => Promise<{ ok: true; value: T } | { ok: false; message: string }>;
} {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(action: () => Promise<T>) => {
    setBusy(true);
    try {
      return { ok: true as const, value: await action() };
    } catch (caught) {
      return { ok: false as const, message: messageOf(caught) };
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, run };
}
