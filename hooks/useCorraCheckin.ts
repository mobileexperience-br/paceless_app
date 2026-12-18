import { useCallback, useState } from 'react';
import { checkIn } from '@/lib/corraQueries';
import { fetchEligibleActivities, hasRated, rate, type EligibleActivity, type Thread } from '@/lib/corraSocialQueries';
import { useCorraAction, useCorraLoad } from '@/hooks/useCorraLoad';

export interface UseCorraCheckin {
  activities: EligibleActivity[];
  rated: boolean;
  busy: boolean;
  error: string | null;
  ratingError: string | null;
  confirm: (activityId: string | null) => Promise<boolean>;
  submitRating: (score: number, feltSafe: boolean) => Promise<void>;
}

interface CheckinData {
  activities: EligibleActivity[];
  rated: boolean;
}

const empty: CheckinData = { activities: [], rated: false };

export function useCorraCheckin(target: Thread | null, startsAt: Date | null, eventUser: { eventId: string; userId: string } | null): UseCorraCheckin {
  const startsMs = startsAt?.getTime() ?? null;
  const load = useCallback(async (): Promise<CheckinData> => {
    if (!target || startsMs === null) return empty;
    const [activities, rated] = await Promise.all([fetchEligibleActivities(new Date(startsMs)), hasRated(target)]);
    return { activities, rated };
  }, [target, startsMs]);
  const state = useCorraLoad(target && startsMs !== null ? load : null, empty);
  const { busy, run } = useCorraAction();
  const [error, setError] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);
  const { reload } = state;

  const confirm = useCallback(
    async (activityId: string | null): Promise<boolean> => {
      if (!eventUser) return false;
      const result = await run(() => checkIn(eventUser.eventId, eventUser.userId, activityId));
      setError(result.ok ? null : result.message);
      return result.ok;
    },
    [eventUser, run],
  );

  const submitRating = useCallback(
    async (score: number, feltSafe: boolean): Promise<void> => {
      if (!target) return;
      const result = await run(() => rate(target, { score, feltSafe }));
      setRatingError(result.ok ? null : result.message);
      await reload();
    },
    [target, run, reload],
  );

  return { activities: state.data.activities, rated: state.data.rated, busy, error: error ?? state.error, ratingError, confirm, submitRating };
}
