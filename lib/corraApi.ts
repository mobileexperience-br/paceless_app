import { errorCodeOf, isNetworkFailure } from '@/lib/functionErrorCode';
import { corraJuntoEnabled } from '@/lib/featureFlags';
import { isCorraErrorCode, type CorraErrorCode } from '@/lib/corraCopy';
import { supabase } from '@/lib/supabase';
import type { ReportReason } from '@/types/corra';

export class CorraApiError extends Error {
  constructor(readonly code: CorraErrorCode) {
    super(code);
  }
}

export interface CreateEventInput {
  title: string;
  neighborhood: string;
  meetingPoint: string;
  startsAt: string;
  durationMin: number;
  phase: string;
  capacity: number;
  accessibleRoute: boolean;
  referenceWorkout: Record<string, string | number> | null;
}

export interface ReportInput {
  reason: ReportReason;
  details?: string;
  targetUserId?: string;
  eventId?: string;
  inviteId?: string;
  messageId?: string;
}

export type InviteDecision = 'accepted' | 'declined' | 'cancelled';

type ActionBody =
  | ({ action: 'create_event' } & CreateEventInput)
  | { action: 'join_event'; eventId: string }
  | { action: 'post_message'; body: string; eventId?: string; inviteId?: string }
  | { action: 'send_invite'; recipientId: string; startsAt: string; meetingPoint: string; note?: string }
  | { action: 'respond_invite'; inviteId: string; decision: InviteDecision }
  | ({ action: 'report' } & ReportInput)
  | { action: 'verify_phone' };

async function invoke(body: ActionBody): Promise<Record<string, unknown>> {
  if (!corraJuntoEnabled) throw new CorraApiError('feature_disabled');
  if (!supabase) throw new CorraApiError('unexpected');
  try {
    const response = await supabase.functions.invoke<Record<string, unknown>>('corra', { body });
    const error: unknown = response.error;
    if (error) {
      if (isNetworkFailure(error)) throw new CorraApiError('offline');
      const code = await errorCodeOf(error);
      throw new CorraApiError(isCorraErrorCode(code) ? code : 'unexpected');
    }
    return response.data ?? {};
  } catch (error) {
    if (error instanceof CorraApiError) throw error;
    throw new CorraApiError(isNetworkFailure(error) ? 'offline' : 'unexpected');
  }
}

function idOf(data: Record<string, unknown>, key: string): string {
  const value = data[key];
  if (typeof value !== 'string') throw new CorraApiError('unexpected');
  return value;
}

export async function createEvent(input: CreateEventInput): Promise<string> {
  return idOf(await invoke({ action: 'create_event', ...input }), 'eventId');
}

export async function joinEvent(eventId: string): Promise<void> {
  await invoke({ action: 'join_event', eventId });
}

export async function postMessage(target: { eventId: string } | { inviteId: string }, body: string): Promise<void> {
  await invoke({ action: 'post_message', body, ...target });
}

export async function sendInvite(recipientId: string, startsAt: string, meetingPoint: string, note: string): Promise<string> {
  const payload = { action: 'send_invite' as const, recipientId, startsAt, meetingPoint };
  return idOf(await invoke(note.trim() ? { ...payload, note: note.trim() } : payload), 'inviteId');
}

export async function respondInvite(inviteId: string, decision: InviteDecision): Promise<void> {
  await invoke({ action: 'respond_invite', inviteId, decision });
}

export async function reportContent(input: ReportInput): Promise<void> {
  await invoke({ action: 'report', ...input });
}

export async function verifyPhone(): Promise<void> {
  await invoke({ action: 'verify_phone' });
}
