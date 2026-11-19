import { useCallback } from 'react';
import { fetchCity, fetchCorraProfile } from '@/lib/corraQueries';
import { useSession } from '@/hooks/useSession';
import { useCorraLoad } from '@/hooks/useCorraLoad';
import type { City, CorraProfile } from '@/types/corra';

export interface CorraProfileState {
  profile: CorraProfile | null;
  city: City | null;
}

const empty: CorraProfileState = { profile: null, city: null };

export interface UseCorraProfile extends CorraProfileState {
  userId: string | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

export function useCorraProfile(): UseCorraProfile {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const load = useCallback(async (): Promise<CorraProfileState> => {
    if (!userId) return empty;
    const profile = await fetchCorraProfile(userId);
    return { profile, city: profile ? await fetchCity(profile.cityId) : null };
  }, [userId]);
  const state = useCorraLoad(userId ? load : null, empty);
  return { ...state.data, userId, loading: state.loading, error: state.error, reload: state.reload };
}
