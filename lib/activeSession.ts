import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseJson, parseSession } from '@/lib/activeSessionParse';
import type { WorkoutType } from '@/lib/activities';
import { peekLastFixTimestamp } from '@/lib/trackBuffer';
import type { RoutePoint } from '@/lib/geo';
import type { TrackState } from '@/lib/trackProcessor';
import type { PlanStep } from '@/types/training';
import { discardTracking } from '@/lib/trackingSession';
import { currentUserId } from '@/lib/activityQueue';
import { decideResume } from '@/lib/resumeDecision';
import { resumeOwnership } from '@/lib/resumeOwnership';
import { reportPlanSession } from '@/lib/planSessionRpc';

export const ACTIVE_SESSION_KEY = 'paceless:active-session';
export const ACTIVE_ROUTE_KEY = 'paceless:active-session-route';
export const RESUME_PROMPTED_KEY = 'paceless:resume-prompted';

export const SESSION_MAX_IDLE_MS = 12 * 60 * 60 * 1000;

const MAX_PERSISTED_ROUTE_POINTS = 20000;

export interface StopwatchSnapshot {
  accumulatedMs: number;
  startedAt: number | null;
}

export interface SessionGuide {
  title: string | null;
  steps: PlanStep[];
}

export interface ActiveSession {
  userId: string;
  activityId: string;
  startedAt: number;
  type: WorkoutType;
  userPlanWorkoutId: string | null;
  updatedAt: number;
  stopwatch: StopwatchSnapshot;
  track: TrackState;
  locked: boolean;
  guide: SessionGuide | null;
}

export interface ResumableSession {
  session: ActiveSession;
  stopwatch: StopwatchSnapshot;
  ownershipUnknown: boolean;
}

let chain: Promise<unknown> = Promise.resolve();

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = chain.then(job, job);
  chain = run.catch(() => undefined);
  return run;
}

function thinRoute(route: RoutePoint[]): RoutePoint[] {
  if (route.length <= MAX_PERSISTED_ROUTE_POINTS) return route;
  return route.filter((_, index) => index % 2 === 0);
}

export function saveActiveSession(session: ActiveSession): Promise<void> {
  const { route, ...track } = session.track;
  const body = JSON.stringify({ ...session, track });
  const routeBody = JSON.stringify(thinRoute(route));
  return enqueue(async () => {
    try {
      await AsyncStorage.multiSet([
        [ACTIVE_SESSION_KEY, body],
        [ACTIVE_ROUTE_KEY, routeBody],
      ]);
    } catch {
      return;
    }
  });
}

export function clearActiveSession(): Promise<void> {
  return enqueue(async () => {
    try {
      await AsyncStorage.multiRemove([ACTIVE_SESSION_KEY, ACTIVE_ROUTE_KEY]);
    } catch {
      return;
    }
  });
}

function readActiveSession(): Promise<ActiveSession | null> {
  return enqueue(async () => {
    try {
      const entries = await AsyncStorage.multiGet([ACTIVE_SESSION_KEY, ACTIVE_ROUTE_KEY]);
      const stored = entries.find(([key]) => key === ACTIVE_SESSION_KEY)?.[1] ?? null;
      const route = entries.find(([key]) => key === ACTIVE_ROUTE_KEY)?.[1] ?? null;
      return parseSession(parseJson(stored), parseJson(route));
    } catch {
      return null;
    }
  });
}

export async function discardActiveSession(): Promise<void> {
  await clearActiveSession();
  await discardTracking();
}

export async function discardOwnActiveSession(): Promise<void> {
  const session = await readActiveSession();
  if (session === null) return;
  if (resumeOwnership(session.userId, await currentUserId()) === 'keep') await discardActiveSession();
}

async function discardOwnSession(session: ActiveSession): Promise<void> {
  await discardActiveSession();
  const planSessionId = session.userPlanWorkoutId;
  if (planSessionId !== null) await reportPlanSession(planSessionId, 'interrupted', 'discarded');
}

export async function discardResumable(resumable: ResumableSession): Promise<void> {
  await discardOwnSession(resumable.session);
}

function restoreStopwatch(session: ActiveSession): StopwatchSnapshot {
  const { accumulatedMs, startedAt } = session.stopwatch;
  if (startedAt === null) return { accumulatedMs, startedAt: null };
  return {
    accumulatedMs: accumulatedMs + Math.max(0, session.updatedAt - startedAt),
    startedAt: null,
  };
}

export async function loadResumableSession(): Promise<ResumableSession | null> {
  const session = await readActiveSession();
  if (!session) return null;
  const lastFixAt = await peekLastFixTimestamp();
  const lastActivityAt = Math.max(session.updatedAt, lastFixAt ?? 0);
  const decision = decideResume(session.userId, await currentUserId(), lastActivityAt, Date.now(), SESSION_MAX_IDLE_MS);
  if (decision.action === 'discard') {
    await discardActiveSession();
    return null;
  }
  if (decision.action === 'expire') {
    await discardOwnSession(session);
    return null;
  }
  return { session, stopwatch: restoreStopwatch(session), ownershipUnknown: decision.ownershipUnknown };
}

export async function readResumePrompted(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(RESUME_PROMPTED_KEY);
  } catch {
    return null;
  }
}

export async function markResumePrompted(activityId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(RESUME_PROMPTED_KEY, activityId);
  } catch {
    return;
  }
}
