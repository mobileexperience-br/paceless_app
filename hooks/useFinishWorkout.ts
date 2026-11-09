import { useEffect, useRef, useState, type RefObject } from 'react';
import { useRouter } from 'expo-router';
import type { RunTracker } from '@/hooks/useRunTracker';
import { track } from '@/lib/analytics';
import { analyticsSessionId } from '@/lib/analyticsRules';
import { trackWorkoutCompleted } from '@/lib/workoutCompletedAnalytics';
import { reportPlanSession, settlePlanSession } from '@/lib/planSessionRpc';
import { useSaveActivity, type NewActivity, type SaveResult } from '@/hooks/useSaveActivity';
import { averagePaceFor, storablePace } from '@/lib/trackProcessor';
import { settlesPlanSession } from '@/lib/planSettlement';
import type { WorkoutType } from '@/lib/activities';
import { setWorkoutSummary } from '@/lib/workoutSummary';
import type { DistanceUnit } from '@/types/preferences';
import type { HeartRateSummary } from '@/types/heartRate';

const MIN_SAVE_SECONDS = 10;

export type FinishOutcome = SaveResult | 'tooShort' | 'error';

interface FinishWorkoutOptions {
  activityId: string;
  type: WorkoutType;
  startedAtRef: RefObject<Date>;
  userPlanWorkoutId: string | null;
  sessionTitle: string | null;
  elapsedSeconds: number;
  tracker: RunTracker;
  distanceUnit: DistanceUnit;
  pause: () => void;
  clearSession: () => Promise<void>;
  closeSync: () => void;
  heartRate: { peek: () => HeartRateSummary | null; finish: () => HeartRateSummary | null };
}

interface FinishWorkout {
  finishing: boolean;
  finished: boolean;
  saving: boolean;
  finish: () => Promise<FinishOutcome>;
}

export function useFinishWorkout({
  activityId,
  type,
  startedAtRef,
  userPlanWorkoutId,
  sessionTitle,
  elapsedSeconds,
  tracker,
  distanceUnit,
  pause,
  clearSession,
  closeSync,
  heartRate,
}: FinishWorkoutOptions): FinishWorkout {
  const router = useRouter();
  const { save, saving } = useSaveActivity();
  const [finishing, setFinishing] = useState<boolean>(false);
  const [finished, setFinished] = useState<boolean>(false);
  const finishingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  const elapsedRef = useRef<number>(elapsedSeconds);
  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  useEffect(() => {
    mountedRef.current = true;
    return (): void => {
      mountedRef.current = false;
    };
  }, []);

  const discardSession = async (): Promise<void> => {
    await clearSession();
    if (userPlanWorkoutId !== null) await reportPlanSession(userPlanWorkoutId, 'interrupted', 'discarded');
  };

  const runFinish = async (): Promise<FinishOutcome> => {
    const seconds = elapsedRef.current;
    pause();
    try {
      const snapshot = await tracker.stop();
      const hr = heartRate.peek();
      if (seconds < MIN_SAVE_SECONDS) {
        track('workout_interrupted', { session_id: analyticsSessionId(userPlanWorkoutId, activityId), reason_optional: 'too_short' });
        if (userPlanWorkoutId !== null) void reportPlanSession(userPlanWorkoutId, 'interrupted', 'too_short');
        heartRate.finish();
        await clearSession();
        return 'tooShort';
      }
      const distanceMeters = Math.round(snapshot.distanceMeters);
      const averagePace = averagePaceFor(snapshot.distanceMeters, seconds);
      const draft: NewActivity = {
        id: activityId,
        type,
        started_at: startedAtRef.current.toISOString(),
        ended_at: new Date().toISOString(),
        duration_seconds: seconds,
        distance_meters: distanceMeters,
        avg_pace_seconds_per_km: storablePace(averagePace),
        route: snapshot.route.length > 0 ? snapshot.route : null,
        splits: snapshot.splits.length > 0 ? snapshot.splits : null,
        user_plan_workout_id: userPlanWorkoutId,
        avg_heart_rate: hr?.avg ?? null,
        max_heart_rate: hr?.max ?? null,
        perceived_effort: null,
        session_title: sessionTitle,
      };
      const status = await save(draft, hr?.samples ?? []);
      if (status !== 'failed') {
        if (settlesPlanSession(status)) void settlePlanSession(userPlanWorkoutId);
        heartRate.finish();
        trackWorkoutCompleted(draft);
        await clearSession();
      }
      setWorkoutSummary({
        type,
        title: sessionTitle,
        startedAt: draft.started_at,
        durationSeconds: seconds,
        distanceMeters,
        averagePaceSecondsPerKm: averagePace,
        splits: snapshot.splits,
        status,
        distanceUnit,
        draft,
        heartRate: hr,
        discardSession,
      });
      closeSync();
      if (mountedRef.current) {
        setFinished(true);
        router.replace('/workout/summary');
      }
      return status;
    } catch {
      tracker.retryTracking();
      return 'error';
    }
  };

  const finish = async (): Promise<FinishOutcome> => {
    if (finishingRef.current) return 'failed';
    finishingRef.current = true;
    setFinishing(true);
    try {
      return await runFinish();
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  };

  return { finishing, finished, saving, finish };
}
