import { useCallback } from 'react';
import { fetchInvite, fetchInvites } from '@/lib/corraSocialQueries';
import { useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';
import type { Invite } from '@/types/corra';

export function useCorraInvites(enabled: boolean): CorraLoad<Invite[]> {
  return useCorraLoad<Invite[]>(enabled ? fetchInvites : null, []);
}

export function useCorraInvite(inviteId: string | null): CorraLoad<Invite | null> {
  const load = useCallback(async (): Promise<Invite | null> => (inviteId ? fetchInvite(inviteId) : null), [inviteId]);
  return useCorraLoad<Invite | null>(inviteId ? load : null, null);
}
