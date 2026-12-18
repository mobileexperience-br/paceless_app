import { useCallback } from 'react';
import { createTrip, deleteTrip, fetchTrips } from '@/lib/corraAccountQueries';
import { useCorraAction, useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';
import type { Trip } from '@/types/corra';

export interface UseCorraTrip extends CorraLoad<Trip[]> {
  busy: boolean;
  add: (cityId: number, startsOn: string, endsOn: string) => Promise<string | null>;
  remove: (tripId: string) => Promise<string | null>;
}

export function useCorraTrip(enabled: boolean): UseCorraTrip {
  const state = useCorraLoad<Trip[]>(enabled ? fetchTrips : null, []);
  const { busy, run } = useCorraAction();
  const { reload } = state;
  const add = useCallback(
    async (cityId: number, startsOn: string, endsOn: string): Promise<string | null> => {
      const result = await run(() => createTrip(cityId, startsOn, endsOn));
      await reload();
      return result.ok ? null : result.message;
    },
    [run, reload],
  );
  const remove = useCallback(
    async (tripId: string): Promise<string | null> => {
      const result = await run(() => deleteTrip(tripId));
      await reload();
      return result.ok ? null : result.message;
    },
    [run, reload],
  );
  return { ...state, busy, add, remove };
}
