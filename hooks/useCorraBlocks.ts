import { useCallback } from 'react';
import { blockUser, fetchBlocked, unblockUser, type BlockedPerson } from '@/lib/corraSocialQueries';
import { useCorraAction, useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';

export interface UseCorraBlocks extends CorraLoad<BlockedPerson[]> {
  busy: boolean;
  block: (userId: string) => Promise<string | null>;
  unblock: (userId: string) => Promise<string | null>;
}

export function useCorraBlocks(enabled: boolean): UseCorraBlocks {
  const state = useCorraLoad<BlockedPerson[]>(enabled ? fetchBlocked : null, []);
  const { busy, run } = useCorraAction();
  const { reload } = state;
  const block = useCallback(
    async (userId: string): Promise<string | null> => {
      const result = await run(() => blockUser(userId));
      if (enabled) await reload();
      return result.ok ? null : result.message;
    },
    [run, reload, enabled],
  );
  const unblock = useCallback(
    async (userId: string): Promise<string | null> => {
      const result = await run(() => unblockUser(userId));
      await reload();
      return result.ok ? null : result.message;
    },
    [run, reload],
  );
  return { ...state, busy, block, unblock };
}
