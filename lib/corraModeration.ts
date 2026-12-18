import { corraClient, run } from '@/lib/corraDb';
import { isRecord } from '@/lib/activities';
import { parseList, parseMessage } from '@/lib/corraParsers';
import type { ModerationItem, ReportReason } from '@/types/corra';

export type ModerationAction = 'dismiss' | 'hide_message' | 'suspend' | 'ban' | 'remove_event' | 'reinstate';

const reasons: readonly ReportReason[] = ['harassment', 'violence', 'spam', 'fake', 'minor', 'other'];

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function parseModerationItem(row: unknown): ModerationItem | null {
  if (!isRecord(row)) return null;
  const id = text(row['id']);
  const reason = reasons.find((item) => item === row['reason']);
  const dueAt = text(row['due_at']);
  if (!id || !reason || !dueAt) return null;
  return {
    id,
    targetUserId: text(row['target_user_id']),
    targetFirstName: text(row['target_first_name']),
    eventId: text(row['event_id']),
    messageId: text(row['message_id']),
    reason,
    details: text(row['details']),
    context: parseList(row['context'], parseMessage),
    severity: row['severity'] === 'high' ? 'high' : 'normal',
    status: text(row['status']) ?? 'open',
    dueAt: new Date(dueAt),
  };
}

export async function isModerator(): Promise<boolean> {
  return (await run(corraClient().rpc('corra_is_moderator'))) === true;
}

export async function fetchModerationQueue(): Promise<ModerationItem[]> {
  return parseList(await run(corraClient().rpc('corra_mod_queue')), parseModerationItem);
}

export async function resolveReport(reportId: string, action: ModerationAction): Promise<void> {
  await run(corraClient().rpc('corra_mod_resolve', { p_report: reportId, p_action: action }));
}
