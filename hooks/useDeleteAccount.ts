import { useCallback, useState } from 'react';
import { clearLocalUserData } from '@/lib/pendingActivityData';
import { cancelReminders } from '@/lib/platform/reminders';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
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
const FETCH_ERROR_NAME = 'FunctionsFetchError';

function isFetchError(error: unknown): boolean {
  return error instanceof Error && error.name === FETCH_ERROR_NAME;
}

type DeletionOutcome = 'deleted' | 'network' | 'failed';

export function useDeleteAccount(): UseDeleteAccount {
  const [deleting, setDeleting] = useState(false);

  const requestDeletion = useCallback(async (client: NonNullable<typeof supabase>): Promise<DeletionOutcome> => {
    try {
      const response = await withTimeout(client.functions.invoke('delete-account'));
      if (response.error === null) return 'deleted';
      return isFetchError(response.error) ? 'network' : 'failed';
    } catch {
      return 'network';
    }
  }, []);

  const deleteAccount = useCallback(async (): Promise<DeleteAccountResult> => {
    if (!supabase) {
      return { error: 'Serviço de conta não configurado.' };
    }
    setDeleting(true);
    try {
      const outcome = await requestDeletion(supabase);
      if (outcome === 'network') return { error: OFFLINE_MESSAGE };
      if (outcome === 'failed') return { error: deleteError };
      await cancelReminders();
      await clearLocalUserData();
      await supabase.auth.signOut({ scope: 'local' });
      return { error: null };
    } finally {
      setDeleting(false);
    }
  }, [requestDeletion]);

  return { deleting, deleteAccount };
}
