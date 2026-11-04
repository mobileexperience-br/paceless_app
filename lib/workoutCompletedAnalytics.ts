import { track } from '@/lib/analytics';
import { analyticsSessionId } from '@/lib/analyticsRules';

export interface CompletedWorkoutDraft {
  id: string;
  user_plan_workout_id: string | null;
  duration_seconds: number;
  distance_meters: number;
}

export function trackWorkoutCompleted(draft: CompletedWorkoutDraft): void {
  track('workout_completed', {
    session_id: analyticsSessionId(draft.user_plan_workout_id, draft.id),
    duration: draft.duration_seconds,
    distance: draft.distance_meters,
    source: 'paceless',
  });
}
