import { useEffect, useSyncExternalStore } from 'react';
import { loadStrap } from '@/lib/strap/strapActions';
import type { StrapSnapshot } from '@/lib/strap/strapSnapshot.ts';
import { strapStore } from '@/lib/strap/strapStore';

export function useStrap(): StrapSnapshot {
  const snapshot = useSyncExternalStore(strapStore.subscribe, strapStore.getSnapshot, strapStore.getSnapshot);
  useEffect(() => {
    if (!snapshot.loaded) void loadStrap();
  }, [snapshot.loaded]);
  return snapshot;
}
