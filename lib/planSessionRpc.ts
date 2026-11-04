import { notifyActivitiesChanged } from '@/lib/activityQueue';
import { enqueueTransition, type InterruptReason, type SessionTransition } from '@/lib/planTransitionQueue';

export type { InterruptReason, SessionTransition } from '@/lib/planTransitionQueue';

export const SHORT_SESSION_REASON: InterruptReason = 'too_short';

export async function reportPlanSession(
  sessionId: string,
  to: SessionTransition,
  reason?: InterruptReason,
): Promise<void> {
  const sent = await enqueueTransition(sessionId, to, reason);
  if (sent && to === 'interrupted') notifyActivitiesChanged();
}

export async function settlePlanSession(sessionId: string | null, unlinked: boolean): Promise<void> {
  if (sessionId === null || !unlinked) return;
  await reportPlanSession(sessionId, 'interrupted', SHORT_SESSION_REASON);
}
