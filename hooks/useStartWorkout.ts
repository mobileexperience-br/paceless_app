import { useCallback, useSyncExternalStore } from 'react';
import { useRouter } from 'expo-router';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { useDialog } from '@/hooks/useDialog';
import { discardResumable, loadResumableSession, type ResumableSession } from '@/lib/activeSession';
import { decideStart, discardsSaved, type PlanLookup, type StartDecision } from '@/lib/startWorkoutDecision';
import { localToday } from '@/lib/planDates';
import { fetchActivePlan } from '@/lib/planQueries';
import { withTimeout } from '@/lib/timeout';
import { isResumePromptOpen, isResuming } from '@/lib/resumePrompt';
import { isWorkoutMounted, isWorkoutOpen, reserveWorkoutOpen } from '@/lib/workoutPresence';

export interface StartOptions {
  freeRun?: boolean;
  directResume?: boolean;
}

export interface UseStartWorkout {
  starting: boolean;
  startWorkout: (sessionId?: string, options?: StartOptions) => Promise<void>;
}

type WorkoutRoute = { pathname: '/workout/[id]'; params: { id: string; session?: string; resume?: string; decided?: string } } | '/workout/atual';

interface OfflineStart {
  saved: ResumableSession | null;
}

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

async function fetchPlanOrFailure(): Promise<PlanLookup> {
  try {
    return { ok: true, plan: await withTimeout(fetchActivePlan(), PLAN_LOOKUP_TIMEOUT_MS) };
  } catch {
    return { ok: false };
  }
}

function routeFor(decision: StartDecision): WorkoutRoute {
  return decision.kind === 'session'
    ? { pathname: '/workout/[id]', params: { id: 'atual', session: decision.sessionId } }
    : '/workout/atual';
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

  const openWorkout = useCallback(async (sessionId: string | undefined, options: StartOptions): Promise<OfflineStart | null> => {
    if (isWorkoutOpen() || isResumePromptOpen() || isResuming()) {
      if (isWorkoutMounted()) router.navigate(RESUME_ROUTE);
      return null;
    }
    const saved = await loadResumableSession();
    if (saved !== null) {
      const samePlanSession = sessionId !== undefined && saved.session.userPlanWorkoutId === sessionId;
      const resume = (options.directResume === true && samePlanSession) || (await askResume());
      if (resume) {
        open(RESUME_ROUTE);
        return null;
      }
    }

    const decision = options.freeRun === true
      ? { kind: 'free' } as const
      : decideStart(sessionId, await fetchPlanOrFailure(), localToday());

    if (decision.kind === 'unreachable') {
      await alert({
        title: 'Sem conexão',
        message: 'Não foi possível verificar este treino agora. Tente novamente.',
      });
      return null;
    }
    if (decision.kind === 'unavailable') {
      await alert({
        title: 'Treino indisponível',
        message: 'Este treino não está mais disponível para iniciar. Confira o plano.',
      });
      return null;
    }
    if (decision.kind === 'offline') return { saved };

    if (saved !== null && discardsSaved(decision)) await discardResumable(saved);
    open(routeFor(decision));
    return null;
  }, [alert, askResume, open, router]);

  const offerOfflineFreeRun = useCallback(async (saved: ResumableSession | null): Promise<void> => {
    const freeRun = await confirm({
      title: 'Sem conexão: iniciar corrida livre?',
      message: 'Não foi possível carregar o plano de hoje. Você pode iniciar uma corrida livre agora.',
      confirmLabel: 'Iniciar corrida livre',
      cancelLabel: 'Cancelar',
    });
    if (!freeRun) return;
    if (saved !== null) await discardResumable(saved);
    open('/workout/atual');
  }, [confirm, open]);

  const startWorkout = useCallback(async (sessionId?: string, options: StartOptions = {}): Promise<void> => {
    if (startInFlight) return;
    startInFlight = true;
    publishStarting(true);
    let pending: OfflineStart | null = null;
    try {
      pending = await openWorkout(sessionId, options);
    } finally {
      publishStarting(false);
      if (pending === null) startInFlight = false;
    }
    if (pending !== null) {
      try {
        await offerOfflineFreeRun(pending.saved);
      } finally {
        startInFlight = false;
      }
    }
  }, [offerOfflineFreeRun, openWorkout]);

  return { starting, startWorkout };
}
