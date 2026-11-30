import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { WatchProvider } from '@/types/watch';

interface UseImportedCount {
  count: number | null;
  refresh: () => Promise<void>;
}

async function fetchImportedCount(provider: WatchProvider): Promise<number | null> {
  if (!supabase) return null;
  try {
    const response = await withTimeout(
      supabase.from('activities').select('id', { count: 'exact', head: true }).eq('source', provider),
    );
    return response.error ? null : response.count;
  } catch {
    return null;
  }
}

export function useImportedCount(provider: WatchProvider, enabled: boolean): UseImportedCount {
  const [count, setCount] = useState<number | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    setCount(enabled ? await fetchImportedCount(provider) : null);
  }, [enabled, provider]);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    void fetchImportedCount(provider).then((value) => {
      if (active) setCount(value);
    });
    return (): void => {
      active = false;
    };
  }, [enabled, provider]);

  return { count: enabled ? count : null, refresh };
}
