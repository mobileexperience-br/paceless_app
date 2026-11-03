import { useCallback, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { validateName } from '@/hooks/validateAuth';
import { supabase } from '@/lib/supabase';

interface UseUpdateName {
  saving: boolean;
  error: string | null;
  save: (value: string) => Promise<boolean>;
  clearError: () => void;
}

export function useUpdateName(): UseUpdateName {
  const { user } = useSession();
  const { refresh } = useProfile();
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
      const profileResult = await supabase
        .from('profiles')
        .update({ name })
        .eq('id', userId)
        .select('id');
      const saved = !profileResult.error && profileResult.data.length > 0;
      if (saved) await supabase.auth.updateUser({ data: { name } });
      setSaving(false);
      if (!saved) {
        setError('Não foi possível salvar o nome. Tente novamente.');
        return false;
      }
      await refresh();
      return true;
    },
    [userId, refresh],
  );

  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  return { saving, error, save, clearError };
}
