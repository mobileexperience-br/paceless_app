import { useCallback, useState } from 'react';
import { clearLocalUserData } from '@/lib/pendingActivityData';
import { cancelReminders } from '@/lib/platform/reminders';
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
const FETCH_ERROR_NAME = 'FunctionsFetchError';
const HTTP_ERROR_NAME = 'FunctionsHttpError';
const DELETE_TIMEOUT_MS = 30000;
const GONE_STATUSES: readonly number[] = [401, 404];

function isFetchError(error: unknown): boolean {
  return error instanceof Error && error.name === FETCH_ERROR_NAME;
}

function isGoneUser(error: unknown): boolean {
  if (!(error instanceof Error) || error.name !== HTTP_ERROR_NAME) return false;
  const context: unknown = Reflect.get(error, 'context');
  return context instanceof Response && GONE_STATUSES.includes(context.status);
}

type DeletionOutcome = 'deleted' | 'network' | 'failed';

export function useDeleteAccount(): UseDeleteAccount {
  const [deleting, setDeleting] = useState(false);
  const { user } = useSession();
  const userId = user?.id ?? null;

  const requestDeletion = useCallback(async (client: NonNullable<typeof supabase>): Promise<DeletionOutcome> => {
    try {
      const response = await withTimeout(client.functions.invoke('delete-account'), DELETE_TIMEOUT_MS);
      if (response.error === null || isGoneUser(response.error)) return 'deleted';
      return isFetchError(response.error) ? 'network' : 'failed';
    } catch {
      return 'network';
    }
  }, []);

  const deleteAccount = useCallback(async (): Promise<DeleteAccountResult> => {
    if (!supabase) {
      return { error: 'Serviço de conta não configurado.' };
    }
    if (userId === null) {
      return { error: deleteError };
    }
    setDeleting(true);
    try {
      const outcome = await requestDeletion(supabase);
      if (outcome === 'network') return { error: OFFLINE_MESSAGE };
      if (outcome === 'failed') return { error: deleteError };
      await cancelReminders();
      await clearLocalUserData(userId);
      await supabase.auth.signOut({ scope: 'local' });
      return { error: null };
    } finally {
      setDeleting(false);
    }
  }, [requestDeletion, userId]);

  return { deleting, deleteAccount };
}
