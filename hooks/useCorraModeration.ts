import { useCallback } from 'react';
import { fetchModerationQueue, isModerator, resolveReport, type ModerationAction } from '@/lib/corraModeration';
import { useCorraAction, useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';
import type { ModerationItem } from '@/types/corra';

interface ModerationData {
  allowed: boolean;
  queue: ModerationItem[];
}

const empty: ModerationData = { allowed: false, queue: [] };

export interface UseCorraModeration extends CorraLoad<ModerationData> {
  busy: boolean;
  resolve: (reportId: string, action: ModerationAction) => Promise<string | null>;
}

async function loadModeration(): Promise<ModerationData> {
  if (!(await isModerator())) return empty;
  return { allowed: true, queue: await fetchModerationQueue() };
}

export function useCorraModeration(): UseCorraModeration {
  const state = useCorraLoad(loadModeration, empty);
  const { busy, run } = useCorraAction();
  const { reload } = state;
  const resolve = useCallback(
    async (reportId: string, action: ModerationAction): Promise<string | null> => {
      const result = await run(() => resolveReport(reportId, action));
      await reload();
      return result.ok ? null : result.message;
    },
    [run, reload],
  );
  return { ...state, busy, resolve };
}

export function useIsCorraModerator(): boolean {
  return useCorraLoad(isModerator, false).data;
}
