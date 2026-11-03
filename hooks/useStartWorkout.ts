import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { useDialog } from '@/hooks/useDialog';
import { discardResumable, loadResumableSession } from '@/lib/activeSession';
import { canStartSession, findSession, isRunSession, startableRunToday } from '@/lib/planProgress';
import { localToday } from '@/lib/planDates';
import { fetchActivePlan } from '@/lib/planQueries';
import { withTimeout } from '@/lib/timeout';
import { isResumePromptOpen, isResuming } from '@/lib/resumePrompt';
import { isWorkoutMounted, isWorkoutOpen, reserveWorkoutOpen } from '@/lib/workoutPresence';
import type { ActivePlan } from '@/types/training';

export interface StartOptions {
  freeRun?: boolean;
  directResume?: boolean;
}

export interface UseStartWorkout {
  starting: boolean;
  startWorkout: (sessionId?: string, options?: StartOptions) => Promise<void>;
}

type PlanLookup = { ok: true; plan: ActivePlan | null } | { ok: false };

type WorkoutRoute = { pathname: '/workout/[id]'; params: { id: string; session?: string; resume?: string } } | '/workout/atual';

const RESUME_ROUTE = { pathname: '/workout/[id]', params: { id: 'atual', resume: '1' } } as const;

let startInFlight = false;

function isStartableSession(plan: ActivePlan | null, sessionId: string, today: string): boolean {
  if (plan === null) return false;
  const session = findSession(plan, sessionId);
  return session !== null && isRunSession(session) && canStartSession(plan, session, today);
}

async function fetchPlanOrFailure(): Promise<PlanLookup> {
  try {
    return { ok: true, plan: await withTimeout(fetchActivePlan()) };
  } catch {
    return { ok: false };
  }
}

export function useStartWorkout(): UseStartWorkout {
  const router = useRouter();
  const { askResume } = useWorkoutDialogs();
  const { confirm, alert } = useDialog();
  const [starting, setStarting] = useState<boolean>(false);

  const openWorkout = useCallback(async (sessionId: string | undefined, options: StartOptions): Promise<void> => {
    const open = (target: WorkoutRoute): void => {
      reserveWorkoutOpen();
      router.push(target);
    };
    if (isWorkoutOpen() || isResumePromptOpen() || isResuming()) {
      if (isWorkoutMounted()) router.navigate(RESUME_ROUTE);
      return;
    }
    const saved = await loadResumableSession();
    if (saved !== null) {
      const samePlanSession = sessionId !== undefined && saved.session.userPlanWorkoutId === sessionId;
      const resume = (options.directResume === true && samePlanSession) || (await askResume());
      if (resume) {
        open(RESUME_ROUTE);
        return;
      }
      await discardResumable(saved);
    }

    if (options.freeRun === true) {
      open('/workout/atual');
      return;
    }

    if (sessionId !== undefined) {
      const planLookup = await fetchPlanOrFailure();
      if (!planLookup.ok) {
        await alert({
          title: 'Sem conexão',
          message: 'Não foi possível verificar este treino agora. Tente novamente.',
        });
        return;
      }
      if (!isStartableSession(planLookup.plan, sessionId, localToday())) {
        await alert({
          title: 'Treino indisponível',
          message: 'Este treino não está mais disponível para iniciar. Confira o plano.',
        });
        return;
      }
      open({ pathname: '/workout/[id]', params: { id: 'atual', session: sessionId } });
      return;
    }

    const lookup = await fetchPlanOrFailure();
    if (!lookup.ok) {
      const freeRun = await confirm({
        title: 'Sem conexão: iniciar corrida livre?',
        message: 'Não foi possível carregar o plano de hoje. Você pode iniciar uma corrida livre agora.',
        confirmLabel: 'Iniciar corrida livre',
        cancelLabel: 'Cancelar',
      });
      if (freeRun) open('/workout/atual');
      return;
    }

    const session = startableRunToday(lookup.plan, localToday());
    if (session !== null) {
      open({ pathname: '/workout/[id]', params: { id: 'atual', session: session.id } });
      return;
    }
    open('/workout/atual');
  }, [alert, askResume, confirm, router]);

  const startWorkout = useCallback(async (sessionId?: string, options: StartOptions = {}): Promise<void> => {
    if (startInFlight) return;
    startInFlight = true;
    setStarting(true);
    try {
      await openWorkout(sessionId, options);
    } finally {
      startInFlight = false;
      setStarting(false);
    }
  }, [openWorkout]);

  return { starting, startWorkout };
}
