import { useCallback, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { savePersonalData, type PersonalPatch } from '@/lib/personalDataSave';
import type { PersonalSaveResult } from '@/lib/personalSaveError';

const messages: Record<Exclude<PersonalSaveResult, 'saved'>, string> = {
  cpf_rejected: 'Não foi possível validar este CPF. Confira os números ou fale com o suporte.',
  cpf_locked: 'O CPF já foi informado e não pode ser alterado.',
  offline: OFFLINE_MESSAGE,
  failed: 'Não foi possível salvar. Tente novamente.',
};

interface UseUpdatePersonalData {
  saving: boolean;
  error: string | null;
  save: (patch: PersonalPatch) => Promise<boolean>;
  setError: (message: string | null) => void;
}

export function useUpdatePersonalData(): UseUpdatePersonalData {
  const { user } = useSession();
  const { applyLocal, refresh } = useProfile();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id ?? null;

  const save = useCallback(
    async (patch: PersonalPatch): Promise<boolean> => {
      if (userId === null) {
        setError(messages.failed);
        return false;
      }
      setError(null);
      setSaving(true);
      const result = await savePersonalData(userId, patch);
      if (result === 'saved') {
        applyLocal(patch);
        await refresh();
      }
      setSaving(false);
      if (result !== 'saved') setError(messages[result]);
      return result === 'saved';
    },
    [userId, applyLocal, refresh],
  );

  return { saving, error, save, setError };
}
