import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useDialog } from '@/hooks/useDialog';
import { discardActiveSession, loadResumableSession } from '@/lib/activeSession';
import { localToday } from '@/lib/planDates';
import { canStartSession, todaySessions } from '@/lib/planProgress';
import { fetchActivePlan } from '@/lib/planQueries';
import { withTimeout } from '@/lib/timeout';
import { isWorkoutOpen } from '@/lib/workoutPresence';
import type { ActivePlan, PlanSession } from '@/types/training';

export interface UseStartWorkout {
  starting: boolean;
  startWorkout: (sessionId?: string) => Promise<void>;
}

type PlanLookup = { ok: true; plan: ActivePlan | null } | { ok: false };

const RESUME_ROUTE = { pathname: '/workout/[id]', params: { id: 'atual', resume: '1' } } as const;

async function fetchPlanOrFailure(): Promise<PlanLookup> {
  try {
    return { ok: true, plan: await withTimeout(fetchActivePlan()) };
  } catch {
    return { ok: false };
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
  const { confirm } = useDialog();
  const { plan } = useActivePlan();
  const [starting, setStarting] = useState<boolean>(false);
  const startingRef = useRef<boolean>(false);

  const openWorkout = useCallback(async (sessionId: string | undefined): Promise<void> => {
    if (isWorkoutOpen()) {
      router.navigate(RESUME_ROUTE);
      return;
    }
    const saved = await loadResumableSession();
    if (saved !== null) {
      const resume = await askResume();
      if (resume) {
        router.push(RESUME_ROUTE);
        return;
      }
      await discardActiveSession();
    }

    if (sessionId !== undefined) {
      router.push({ pathname: '/workout/[id]', params: { id: 'atual', session: sessionId } });
      return;
    }

    const lookup: PlanLookup = plan !== null ? { ok: true, plan } : await fetchPlanOrFailure();
    if (!lookup.ok) {
      const freeRun = await confirm({
        title: 'Sem conexão: iniciar corrida livre?',
        message: 'Não foi possível carregar o plano de hoje. Você pode iniciar uma corrida livre agora.',
        confirmLabel: 'Iniciar corrida livre',
        cancelLabel: 'Cancelar',
      });
      if (freeRun) router.push('/workout/atual');
      return;
    }

    const session = startableRunToday(lookup.plan);
    if (session !== null) {
      router.push({ pathname: '/workout/[id]', params: { id: 'atual', session: session.id } });
      return;
    }
    router.push('/workout/atual');
  }, [askResume, confirm, plan, router]);

  const startWorkout = useCallback(async (sessionId?: string): Promise<void> => {
    if (startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    try {
      await openWorkout(sessionId);
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }, [openWorkout]);

  return { starting, startWorkout };
}
