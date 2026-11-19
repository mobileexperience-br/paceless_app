import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { peekPickedCity } from '@/lib/corraCityPick';
import { phaseFor } from '@/lib/corraPhase';
import { activateCorra } from '@/lib/corraQueries';
import { parseBirthDate } from '@/lib/personalData';
import { savePersonalData } from '@/lib/personalDataSave';
import { messageOf } from '@/hooks/useCorraLoad';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import type { City, CorraPhase } from '@/types/corra';

export interface UseCorraActivation {
  city: City | null;
  phase: CorraPhase;
  planWeek: number | null;
  firstName: string;
  avatarUrl: string | null;
  needsBirthDate: boolean;
  busy: boolean;
  activate: (input: { showPhoto: boolean; birthDate: string }) => Promise<string | null>;
}

export function useCorraActivation(): UseCorraActivation {
  const { user } = useSession();
  const { profile, name, avatarUrl, applyLocal } = useProfile();
  const { plan } = useActivePlan({ live: false });
  const [city, setCity] = useState<City | null>(null);
  const [busy, setBusy] = useState(false);
  const planWeek = plan ? plan.currentWeek : null;
  const phase = phaseFor(profile?.level ?? null, planWeek);
  const needsBirthDate = !profile?.birth_date;

  useFocusEffect(
    useCallback((): void => {
      setCity(peekPickedCity('activate'));
    }, []),
  );

  const activate = useCallback(
    async (input: { showPhoto: boolean; birthDate: string }): Promise<string | null> => {
      if (!user || !city) return 'Escolha sua cidade.';
      setBusy(true);
      try {
        if (needsBirthDate) {
          const birthDate = parseBirthDate(input.birthDate);
          if (!birthDate) return 'Informe uma data de nascimento válida.';
          if ((await savePersonalData(user.id, { birth_date: birthDate })) !== 'saved') {
            return 'Não foi possível salvar a data de nascimento.';
          }
          applyLocal({ birth_date: birthDate });
        }
        await activateCorra({ cityId: city.id, phase, planWeek, showPhoto: input.showPhoto });
        return null;
      } catch (caught) {
        return messageOf(caught);
      } finally {
        setBusy(false);
      }
    },
    [user, city, needsBirthDate, applyLocal, phase, planWeek],
  );

  return {
    city,
    phase,
    planWeek,
    firstName: (name ?? '').split(' ')[0] ?? '',
    avatarUrl,
    needsBirthDate,
    busy,
    activate,
  };
}
