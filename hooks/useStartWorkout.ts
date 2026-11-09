import { useCallback, useSyncExternalStore } from 'react';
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

type WorkoutRoute = { pathname: '/workout/[id]'; params: { id: string; session?: string; resume?: string; decided?: string } } | '/workout/atual';

const RESUME_ROUTE = { pathname: '/workout/[id]', params: { id: 'atual', resume: '1', decided: '1' } } as const;
const PLAN_LOOKUP_TIMEOUT_MS = 3000;

let startInFlight = false;
let startingNow = false;
const startingListeners = new Set<() => void>();

function publishStarting(value: boolean): void {
  startingNow = value;
  startingListeners.forEach((listener) => {
    listener();
  });
}

function subscribeStarting(listener: () => void): () => void {
  startingListeners.add(listener);
  return (): void => {
    startingListeners.delete(listener);
  };
}

function readStarting(): boolean {
  return startingNow;
}

function isStartableSession(plan: ActivePlan | null, sessionId: string, today: string): boolean {
  if (plan === null) return false;
  const session = findSession(plan, sessionId);
  return session !== null && isRunSession(session) && canStartSession(plan, session, today);
}

async function fetchPlanOrFailure(): Promise<PlanLookup> {
  try {
    return { ok: true, plan: await withTimeout(fetchActivePlan(), PLAN_LOOKUP_TIMEOUT_MS) };
  } catch {
    return { ok: false };
  }
}

export function useStartWorkout(): UseStartWorkout {
  const router = useRouter();
  const { askResume } = useWorkoutDialogs();
  const { confirm, alert } = useDialog();
  const starting = useSyncExternalStore(subscribeStarting, readStarting, readStarting);

  const open = useCallback((target: WorkoutRoute): void => {
    reserveWorkoutOpen();
    router.push(target);
  }, [router]);

  const openWorkout = useCallback(async (sessionId: string | undefined, options: StartOptions): Promise<boolean> => {
    if (isWorkoutOpen() || isResumePromptOpen() || isResuming()) {
      if (isWorkoutMounted()) router.navigate(RESUME_ROUTE);
      return false;
    }
    const saved = await loadResumableSession();
    if (saved !== null) {
      const samePlanSession = sessionId !== undefined && saved.session.userPlanWorkoutId === sessionId;
      const resume = (options.directResume === true && samePlanSession) || (await askResume());
      if (resume) {
        open(RESUME_ROUTE);
        return false;
      }
      await discardResumable(saved);
    }

    if (options.freeRun === true) {
      open('/workout/atual');
      return false;
    }

    if (sessionId !== undefined) {
      const planLookup = await fetchPlanOrFailure();
      if (!planLookup.ok) {
        await alert({
          title: 'Sem conexão',
          message: 'Não foi possível verificar este treino agora. Tente novamente.',
        });
        return false;
      }
      if (!isStartableSession(planLookup.plan, sessionId, localToday())) {
        await alert({
          title: 'Treino indisponível',
          message: 'Este treino não está mais disponível para iniciar. Confira o plano.',
        });
        return false;
      }
      open({ pathname: '/workout/[id]', params: { id: 'atual', session: sessionId } });
      return false;
    }

    const lookup = await fetchPlanOrFailure();
    if (!lookup.ok) return true;

    const session = startableRunToday(lookup.plan, localToday());
    if (session !== null) {
      open({ pathname: '/workout/[id]', params: { id: 'atual', session: session.id } });
      return false;
    }
    open('/workout/atual');
    return false;
  }, [alert, askResume, open, router]);

  const offerOfflineFreeRun = useCallback(async (): Promise<void> => {
    const freeRun = await confirm({
      title: 'Sem conexão: iniciar corrida livre?',
      message: 'Não foi possível carregar o plano de hoje. Você pode iniciar uma corrida livre agora.',
      confirmLabel: 'Iniciar corrida livre',
      cancelLabel: 'Cancelar',
    });
    if (freeRun) open('/workout/atual');
  }, [confirm, open]);

  const startWorkout = useCallback(async (sessionId?: string, options: StartOptions = {}): Promise<void> => {
    if (startInFlight) return;
    startInFlight = true;
    publishStarting(true);
    let offline = false;
    try {
      offline = await openWorkout(sessionId, options);
    } finally {
      publishStarting(false);
      if (!offline) startInFlight = false;
    }
    if (offline) {
      try {
        await offerOfflineFreeRun();
      } finally {
        startInFlight = false;
      }
    }
  }, [offerOfflineFreeRun, openWorkout]);

  return { starting, startWorkout };
}
