import { useCallback } from 'react';
import { postMessage } from '@/lib/corraApi';
import { fetchMessages, type Thread } from '@/lib/corraSocialQueries';
import { useCorraAction, useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';
import type { CorraMessage } from '@/types/corra';

export interface UseCorraBoard extends CorraLoad<CorraMessage[]> {
  sending: boolean;
  send: (body: string) => Promise<string | null>;
}

export function useCorraBoard(thread: Thread | null): UseCorraBoard {
  const eventId = thread && 'eventId' in thread ? thread.eventId : null;
  const inviteId = thread && 'inviteId' in thread ? thread.inviteId : null;
  const load = useCallback(async (): Promise<CorraMessage[]> => {
    if (eventId) return fetchMessages({ eventId });
    if (inviteId) return fetchMessages({ inviteId });
    return [];
  }, [eventId, inviteId]);
  const state = useCorraLoad<CorraMessage[]>(eventId || inviteId ? load : null, []);
  const { busy, run } = useCorraAction();
  const { reload } = state;
  const send = useCallback(
    async (body: string): Promise<string | null> => {
      const target = eventId ? { eventId } : inviteId ? { inviteId } : null;
      if (!target) return null;
      const result = await run(() => postMessage(target, body));
      if (!result.ok) return result.message;
      await reload();
      return null;
    },
    [eventId, inviteId, run, reload],
  );
  return { ...state, sending: busy, send };
}
