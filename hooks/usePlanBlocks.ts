import { useMemo } from 'react';
import { useActivePlan } from '@/hooks/useActivePlan';
import type { SessionGuide } from '@/lib/activeSession';
import { findSession } from '@/lib/planProgress';
import { expandBlocks, type WorkoutBlock } from '@/lib/workoutBlocks';
import type { ActivePlan } from '@/types/training';

export function liveSessionGuide(plan: ActivePlan | null, userPlanWorkoutId: string | null): SessionGuide | null {
  if (userPlanWorkoutId === null || plan === null) return null;
  const session = findSession(plan, userPlanWorkoutId);
  if (!session) return null;
  const steps = session.workout.kind === 'run' ? session.workout.steps : [];
  return { title: session.workout.title, steps };
}

interface SessionGuideView {
  guide: SessionGuide | null;
  blocks: WorkoutBlock[];
  title: string | null;
}

export function useSessionGuide(userPlanWorkoutId: string | null, storedGuide: SessionGuide | null): SessionGuideView {
  const { plan } = useActivePlan({ live: false });
  const guide = liveSessionGuide(plan, userPlanWorkoutId) ?? storedGuide;
  const blocks = useMemo(() => (guide === null ? [] : expandBlocks(guide.steps)), [guide]);
  return { guide, blocks, title: guide?.title ?? null };
}
