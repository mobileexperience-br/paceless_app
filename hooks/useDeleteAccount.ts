import { useCallback, useState } from 'react';
import { clearPendingActivityData } from '@/lib/pendingActivityData';
import { cancelReminders } from '@/lib/platform/reminders';
import { clearHeartRateLocalData } from '@/lib/strapDevice';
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

export function useDeleteAccount(): UseDeleteAccount {
  const [deleting, setDeleting] = useState(false);

  const deleteAccount = useCallback(async (): Promise<DeleteAccountResult> => {
    if (!supabase) {
      return { error: 'Serviço de conta não configurado.' };
    }
    setDeleting(true);
    try {
      const response = await withTimeout(supabase.functions.invoke('delete-account'));
      if (response.error) return { error: deleteError };
      await cancelReminders();
      await clearHeartRateLocalData();
      await clearPendingActivityData();
      await supabase.auth.signOut({ scope: 'local' });
      return { error: null };
    } catch {
      return { error: deleteError };
    } finally {
      setDeleting(false);
    }
  }, []);

  return { deleting, deleteAccount };
}
