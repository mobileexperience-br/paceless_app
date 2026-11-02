import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { discardActiveSession, loadResumableSession } from '@/lib/activeSession';
import { localToday } from '@/lib/planDates';
import { canStartSession, todaySessions } from '@/lib/planProgress';
import { fetchActivePlan } from '@/lib/planQueries';
import type { ActivePlan, PlanSession } from '@/types/training';

export interface UseStartWorkout {
  startWorkout: () => Promise<void>;
}

async function loadPlanOrNull(): Promise<ActivePlan | null> {
  try {
    return await fetchActivePlan();
  } catch {
    return null;
  }
}

function startableRunToday(plan: ActivePlan | null): PlanSession | null {
  if (plan === null) return null;
  const today = localToday();
  return (
    todaySessions(plan, today).find(
      (session) => session.workout.kind === 'run' && canStartSession(plan, session, today),
    ) ?? null
  );
}

export function useStartWorkout(): UseStartWorkout {
  const router = useRouter();
  const { askResume } = useWorkoutDialogs();

  const startWorkout = useCallback(async (): Promise<void> => {
    const saved = await loadResumableSession();
    if (saved !== null) {
      const resume = await askResume();
      if (resume) {
        router.push({ pathname: '/workout/[id]', params: { id: 'atual', resume: '1' } });
        return;
      }
      await discardActiveSession();
    }

    const session = startableRunToday(await loadPlanOrNull());
    if (session !== null) {
      router.push({ pathname: '/workout/[id]', params: { id: 'atual', session: session.id } });
      return;
    }
    router.push('/workout/atual');
  }, [askResume, router]);

  return { startWorkout };
}
