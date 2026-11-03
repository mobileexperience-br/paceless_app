import { notifyActivitiesChanged } from '@/lib/activityQueue';
import { createKeyedQueue } from '@/lib/keyedQueue';
import { supabase } from '@/lib/supabase';

export type SessionTransition = 'in_progress' | 'paused' | 'interrupted';
export type InterruptReason = 'discarded' | 'too_short';

type TransitionOutcome = 'sent' | 'permanent' | 'transient';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 400;
const PERMANENT_ERROR_CODES = new Set(['28000', 'P0001', 'P0002']);

const enqueue = createKeyedQueue();

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendTransition(
  sessionId: string,
  to: SessionTransition,
  reason: InterruptReason | undefined,
): Promise<TransitionOutcome> {
  if (!supabase) return 'permanent';
  try {
    const { error } = await supabase.rpc('transition_plan_session', {
      p_session: sessionId,
      p_to: to,
      p_reason: reason ?? null,
    });
    if (!error) return 'sent';
    return PERMANENT_ERROR_CODES.has(error.code) ? 'permanent' : 'transient';
  } catch {
    return 'transient';
  }
}

function transitionJob(
  sessionId: string,
  to: SessionTransition,
  reason: InterruptReason | undefined,
): () => Promise<void> {
  return async (): Promise<void> => {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const outcome = await sendTransition(sessionId, to, reason);
      if (outcome === 'sent') {
        if (to === 'interrupted') notifyActivitiesChanged();
        return;
      }
      if (outcome === 'permanent') return;
      if (attempt < MAX_ATTEMPTS) await wait(RETRY_DELAY_MS * attempt);
    }
  };
}

export function reportPlanSession(
  sessionId: string,
  to: SessionTransition,
  reason?: InterruptReason,
): Promise<void> {
  return enqueue(sessionId, transitionJob(sessionId, to, reason));
}
