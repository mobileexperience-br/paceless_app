import { useCallback, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { savePersonalData, saveOwnCpf, type PersonalPatch } from '@/lib/personalDataSave';
import { isFieldRejection, type PersonalSaveResult, type FieldRejection } from '@/lib/personalSaveError';
import type { ProfileRow } from '@/types/database';

const messages: Record<Exclude<PersonalSaveResult, 'saved' | FieldRejection>, string> = {
  sex_invalid: 'Escolha uma das opções de sexo.',
  cpf_rejected: 'Não foi possível validar este CPF. Confira os números ou fale com o suporte.',
  cpf_locked: 'O CPF já foi informado e não pode ser alterado.',
  offline: OFFLINE_MESSAGE,
  failed: 'Não foi possível salvar. Tente novamente.',
};

interface UseUpdatePersonalData {
  saving: boolean;
  error: string | null;
  save: (patch: PersonalPatch) => Promise<PersonalSaveResult>;
  saveCpf: (cpf: string) => Promise<PersonalSaveResult>;
  setError: (message: string | null) => void;
}

export function useUpdatePersonalData(): UseUpdatePersonalData {
  const { user } = useSession();
  const { applyLocal, refresh } = useProfile();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id ?? null;

  const commit = useCallback(
    async (
      changes: Partial<ProfileRow>,
      write: (id: string) => Promise<PersonalSaveResult>,
    ): Promise<PersonalSaveResult> => {
      if (userId === null) {
        setError(messages.failed);
        return 'failed';
      }
      setError(null);
      setSaving(true);
      const result = await write(userId);
      if (result === 'saved') {
        applyLocal(changes);
        setSaving(false);
        void refresh();
        return result;
      }
      if (result === 'cpf_locked') await refresh();
      setSaving(false);
      if (!isFieldRejection(result)) setError(messages[result]);
      return result;
    },
    [userId, applyLocal, refresh],
  );

  const save = useCallback(
    (patch: PersonalPatch): Promise<PersonalSaveResult> => {
      if (Object.keys(patch).length === 0) return Promise.resolve('saved');
      return commit(patch, (id) => savePersonalData(id, patch));
    },
    [commit],
  );

  const saveCpf = useCallback(
    (cpf: string): Promise<PersonalSaveResult> => commit({ cpf }, () => saveOwnCpf(cpf)),
    [commit],
  );

  return { saving, error, save, saveCpf, setError };
}
