import { canStartSession, findSession, isRunSession, startableRunToday } from '@/lib/planProgress';
import type { ActivePlan } from '@/types/training';

export type PlanLookup = { ok: true; plan: ActivePlan | null } | { ok: false };

export type StartDecision =
  | { kind: 'free' }
  | { kind: 'session'; sessionId: string }
  | { kind: 'unreachable' }
  | { kind: 'unavailable' }
  | { kind: 'offline' };

function isStartableSession(plan: ActivePlan | null, sessionId: string, today: string): boolean {
  if (plan === null) return false;
  const session = findSession(plan, sessionId);
  return session !== null && isRunSession(session) && canStartSession(plan, session, today);
}

export function decideStart(sessionId: string | undefined, lookup: PlanLookup, today: string): StartDecision {
  if (sessionId !== undefined) {
    if (!lookup.ok) return { kind: 'unreachable' };
    return isStartableSession(lookup.plan, sessionId, today) ? { kind: 'session', sessionId } : { kind: 'unavailable' };
  }
  if (!lookup.ok) return { kind: 'offline' };
  const session = startableRunToday(lookup.plan, today);
  return session === null ? { kind: 'free' } : { kind: 'session', sessionId: session.id };
}

export function discardsSaved(decision: StartDecision): boolean {
  return decision.kind === 'free' || decision.kind === 'session';
}
