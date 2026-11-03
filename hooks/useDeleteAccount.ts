import { useCallback, useState } from 'react';
import { clearLocalUserData } from '@/lib/pendingActivityData';
import { cancelReminders } from '@/lib/platform/reminders';
import { supabase } from '@/lib/supabase';

interface DeleteAccountResult {
  error: string | null;
}

interface UseDeleteAccount {
  deleting: boolean;
  deleteAccount: () => Promise<DeleteAccountResult>;
}

const deleteError = 'Não foi possível excluir a conta. Tente novamente.';

export function useDeleteAccount(): UseDeleteAccount {
  const [deleting, setDeleting] = useState(false);

  const requestDeletion = useCallback(async (client: NonNullable<typeof supabase>): Promise<boolean> => {
    try {
      const response = await client.functions.invoke('delete-account');
      return response.error === null;
    } catch {
      return false;
    }
  }, []);

  const deleteAccount = useCallback(async (): Promise<DeleteAccountResult> => {
    if (!supabase) {
      return { error: 'Serviço de conta não configurado.' };
    }
    setDeleting(true);
    try {
      const deleted = await requestDeletion(supabase);
      if (!deleted) return { error: deleteError };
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
