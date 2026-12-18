import { useCallback } from 'react';
import { fetchPeople, fetchPerson } from '@/lib/corraSocialQueries';
import { useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';
import type { CorraPhase, PersonProfile, PersonSummary } from '@/types/corra';

export function useCorraPeople(cityId: number | null, phase: CorraPhase | null): CorraLoad<PersonSummary[]> {
  const load = useCallback(async (): Promise<PersonSummary[]> => (cityId === null ? [] : fetchPeople(cityId, phase)), [cityId, phase]);
  return useCorraLoad<PersonSummary[]>(cityId === null ? null : load, []);
}

export function useCorraPerson(userId: string | null): CorraLoad<PersonProfile | null> {
  const load = useCallback(async (): Promise<PersonProfile | null> => (userId ? fetchPerson(userId) : null), [userId]);
  return useCorraLoad<PersonProfile | null>(userId ? load : null, null);
}
