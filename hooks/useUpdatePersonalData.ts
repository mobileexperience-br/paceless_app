import { useCallback, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { currentProfileRevision } from '@/lib/profileGuard';
import { fetchProfile } from '@/lib/profileFetch';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { savePersonalData, saveOwnCpf, type PersonalPatch } from '@/lib/personalDataSave';
import {
  isFieldRejection,
  type FieldRejection,
  type PersonalSaveResult,
  type ResolvedSaveResult,
} from '@/lib/personalSaveError';
import type { ProfileRow } from '@/types/database';

const messages: Record<Exclude<ResolvedSaveResult, 'saved' | FieldRejection>, string> = {
  sex_invalid: 'Escolha uma das opções de sexo.',
  cpf_rejected: 'Não foi possível salvar este CPF. Confira o número.',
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

function sameValues(row: ProfileRow, changes: Partial<ProfileRow>): boolean {
  return (Object.keys(changes) as (keyof ProfileRow)[]).every((key) => row[key] === changes[key]);
}

async function reconcileTimeout(userId: string, changes: Partial<ProfileRow>): Promise<ResolvedSaveResult> {
  const fresh = await fetchProfile(userId, currentProfileRevision());
  if (fresh.row === null || fresh.fromCache) return 'offline';
  return sameValues(fresh.row, changes) ? 'saved' : 'offline';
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
    ): Promise<ResolvedSaveResult> => {
      if (userId === null) {
        setError(messages.failed);
        return 'failed';
      }
      setError(null);
      setSaving(true);
      const attempt = await write(userId);
      const result: ResolvedSaveResult = attempt === 'uncertain' ? await reconcileTimeout(userId, changes) : attempt;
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
    (patch: PersonalPatch): Promise<ResolvedSaveResult> => {
      if (Object.keys(patch).length === 0) return Promise.resolve('saved');
      return commit(patch, (id) => savePersonalData(id, patch));
    },
    [commit],
  );

  const saveCpf = useCallback(
    (cpf: string): Promise<ResolvedSaveResult> => commit({ cpf }, () => saveOwnCpf(cpf)),
    [commit],
  );

  return { saving, error, save, saveCpf, setError };
}
