import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Linking from 'expo-linking';
import { useFocusEffect } from 'expo-router';
import { fetchWatchConnections, WATCH_INTEGRATIONS_ENABLED } from '@/lib/watchIntegrations';
import type { WatchConnection } from '@/types/watch';

interface UseWatchConnections {
  connections: WatchConnection[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const LOAD_ERROR = 'Não foi possível carregar seus relógios. Tente novamente.';

export function useWatchConnections(): UseWatchConnections {
  const [connections, setConnections] = useState<WatchConnection[]>([]);
  const [loading, setLoading] = useState<boolean>(WATCH_INTEGRATIONS_ENABLED);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    if (!WATCH_INTEGRATIONS_ENABLED) return;
    setLoading(true);
    try {
      setConnections(await fetchWatchConnections());
      setError(null);
    } catch {
      setError(LOAD_ERROR);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  useEffect(() => {
    if (!WATCH_INTEGRATIONS_ENABLED) return undefined;
    const urlSubscription = Linking.addEventListener('url', () => {
      void refresh();
    });
    const appStateSubscription = AppState.addEventListener('change', (state): void => {
      if (state === 'active') void refresh();
    });
    return (): void => {
      urlSubscription.remove();
      appStateSubscription.remove();
    };
  }, [refresh]);

  return { connections, loading, error, refresh };
}
