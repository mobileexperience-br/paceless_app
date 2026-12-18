import { useCallback, useState } from 'react';
import { defaultPushPrefs, fetchPushPrefs, savePushPrefs, type CorraPushPrefs } from '@/lib/corraAccountQueries';
import { messageOf, useCorraLoad } from '@/hooks/useCorraLoad';

export interface UseCorraPushPrefs {
  prefs: CorraPushPrefs;
  error: string | null;
  toggle: (key: keyof CorraPushPrefs, value: boolean) => Promise<void>;
}

export function useCorraPushPrefs(userId: string | null): UseCorraPushPrefs {
  const load = useCallback(async (): Promise<CorraPushPrefs> => (userId ? fetchPushPrefs(userId) : defaultPushPrefs), [userId]);
  const state = useCorraLoad(userId ? load : null, defaultPushPrefs);
  const [local, setLocal] = useState<CorraPushPrefs | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const prefs = local ?? state.data;

  const toggle = useCallback(
    async (key: keyof CorraPushPrefs, value: boolean): Promise<void> => {
      if (!userId) return;
      const next = { ...prefs, [key]: value };
      setLocal(next);
      try {
        await savePushPrefs(userId, next);
        setSaveError(null);
      } catch (caught) {
        setLocal(prefs);
        setSaveError(messageOf(caught));
      }
    },
    [userId, prefs],
  );

  return { prefs, error: saveError ?? state.error, toggle };
}
