import { useCallback, useState } from 'react';
import { clearLocalUserData } from '@/lib/pendingActivityData';
import { cancelReminders } from '@/lib/platform/reminders';
import { classifyDeleteError, type DeleteResponseOutcome } from '@/lib/deleteAccountOutcome';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { useSession } from '@/hooks/useSession';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

interface DeleteAccountResult {
  error: string | null;
}

interface UseDeleteAccount {
  deleting: boolean;
  deleteAccount: () => Promise<DeleteAccountResult>;
}

const deleteError = 'Não foi possível excluir a conta. Tente novamente.';
const serviceError = 'Serviço de conta indisponível. Tente novamente em instantes.';
const DELETE_TIMEOUT_MS = 30000;

export function useDeleteAccount(): UseDeleteAccount {
  const [deleting, setDeleting] = useState(false);
  const { user } = useSession();
  const userId = user?.id ?? null;

  const requestDeletion = useCallback(async (client: NonNullable<typeof supabase>): Promise<DeleteResponseOutcome> => {
    try {
      const response = await withTimeout(client.functions.invoke('delete-account'), DELETE_TIMEOUT_MS);
      return response.error === null ? 'deleted' : classifyDeleteError(response.error);
    } catch {
      return 'network';
    }
  }, []);

  const deletionWithSession = useCallback(async (client: NonNullable<typeof supabase>): Promise<DeleteResponseOutcome> => {
    const first = await requestDeletion(client);
    if (first !== 'unauthorized') return first;
    const { error } = await client.auth.refreshSession();
    if (error) return 'failed';
    const retry = await requestDeletion(client);
    return retry === 'unauthorized' ? 'failed' : retry;
  }, [requestDeletion]);

  const deleteAccount = useCallback(async (): Promise<DeleteAccountResult> => {
    if (!supabase) {
      return { error: 'Serviço de conta não configurado.' };
    }
    if (userId === null) {
      return { error: deleteError };
    }
    setDeleting(true);
    try {
      const outcome = await deletionWithSession(supabase);
      if (outcome === 'network') return { error: OFFLINE_MESSAGE };
      if (outcome === 'service') return { error: serviceError };
      if (outcome !== 'deleted') return { error: deleteError };
      await cancelReminders().catch(() => undefined);
      await clearLocalUserData(userId).catch(() => undefined);
      await supabase.auth.signOut({ scope: 'local' });
      return { error: null };
    } finally {
      setDeleting(false);
    }
  }, [deletionWithSession, userId]);

  return { deleting, deleteAccount };
}
