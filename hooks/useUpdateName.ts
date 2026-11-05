import { useCallback, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { validateName } from '@/hooks/validateAuth';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

const saveError = 'Não foi possível salvar o nome. Tente novamente.';

function isNetworkFailure(message: string): boolean {
  const text = message.toLowerCase();
  return text.includes('timeout') || text.includes('network') || text.includes('fetch');
}

interface UseUpdateName {
  saving: boolean;
  error: string | null;
  save: (value: string) => Promise<boolean>;
  clearError: () => void;
}

export function useUpdateName(): UseUpdateName {
  const { user } = useSession();
  const { applyLocal, refresh } = useProfile();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id ?? null;

  const save = useCallback(
    async (value: string): Promise<boolean> => {
      const invalid = validateName(value);
      if (invalid) {
        setError(invalid);
        return false;
      }
      if (!supabase || !userId) {
        setError('Serviço não configurado.');
        return false;
      }
      const name = value.trim();
      setError(null);
      setSaving(true);
      try {
        const profileResult = await withTimeout(
          supabase.from('profiles').update({ name }).eq('id', userId).select('id'),
        );
        const profileSaved = !profileResult.error && profileResult.data.length > 0;
        if (!profileSaved) {
          const networkFailed = profileResult.error !== null && isNetworkFailure(profileResult.error.message);
          setError(networkFailed ? OFFLINE_MESSAGE : saveError);
          return false;
        }
        applyLocal({ name });
        await refresh();
        await withTimeout(supabase.auth.updateUser({ data: { name } })).catch(() => undefined);
        return true;
      } catch (caught: unknown) {
        const networkFailed = caught instanceof Error && isNetworkFailure(caught.message);
        setError(networkFailed ? OFFLINE_MESSAGE : saveError);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [userId, applyLocal, refresh],
  );

  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  return { saving, error, save, clearError };
}
