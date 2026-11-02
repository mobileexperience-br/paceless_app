import { useMemo } from 'react';
import { useActivePlan } from '@/hooks/useActivePlan';
import { findSession } from '@/lib/planProgress';
import { expandBlocks, type WorkoutBlock } from '@/lib/workoutBlocks';
import type { PlanSession, PlanStep } from '@/types/training';

function usePlanSession(userPlanWorkoutId: string | null): PlanSession | null {
  const { plan } = useActivePlan();
  return userPlanWorkoutId !== null && plan !== null ? findSession(plan, userPlanWorkoutId) : null;
}

export function usePlanBlocks(userPlanWorkoutId: string | null): WorkoutBlock[] {
  const session = usePlanSession(userPlanWorkoutId);
  const steps: PlanStep[] | null = session?.workout.kind === 'run' ? session.workout.steps : null;
  return useMemo(() => (steps === null ? [] : expandBlocks(steps)), [steps]);
}

export function usePlanSessionTitle(userPlanWorkoutId: string | null): string | null {
  return usePlanSession(userPlanWorkoutId)?.workout.title ?? null;
}
