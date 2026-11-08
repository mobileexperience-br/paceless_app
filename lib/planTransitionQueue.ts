import { createKeyedQueue } from '@/lib/keyedQueue';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

export type SessionTransition = 'in_progress' | 'paused' | 'interrupted';
export type InterruptReason = 'discarded' | 'too_short';

type TransitionOutcome = 'sent' | 'permanent' | 'transient';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 400;
const PERMANENT_ERROR_CODES = new Set(['28000', 'P0001']);
const SESSION_NOT_FOUND = 'session_not_found';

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
    const { error } = await withTimeout(
      supabase.rpc('transition_plan_session', {
        p_session: sessionId,
        p_to: to,
        p_reason: reason ?? null,
      }),
    );
    if (!error) return 'sent';
    const permanent = PERMANENT_ERROR_CODES.has(error.code) || error.message.includes(SESSION_NOT_FOUND);
    return permanent ? 'permanent' : 'transient';
  } catch {
    return 'transient';
  }
}

function transitionJob(
  sessionId: string,
  to: SessionTransition,
  reason: InterruptReason | undefined,
): () => Promise<boolean> {
  return async (): Promise<boolean> => {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const outcome = await sendTransition(sessionId, to, reason);
      if (outcome === 'sent') return true;
      if (outcome === 'permanent') return false;
      if (attempt < MAX_ATTEMPTS) await wait(RETRY_DELAY_MS * attempt);
    }
    return false;
  };
}

export function enqueueTransition(
  sessionId: string,
  to: SessionTransition,
  reason?: InterruptReason,
): Promise<boolean> {
  let sent = false;
  return enqueue(sessionId, async (): Promise<void> => {
    sent = await transitionJob(sessionId, to, reason)();
  }).then(() => sent);
}
