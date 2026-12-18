import { optionalText, uuidField, type Fields } from '../_shared/corra/input.ts';
import { isReportReason, reviewDueAt, severityOf } from '../_shared/corra/reportSeverity.ts';
import { CorraError, unwrap, type Ctx } from './context.ts';

interface Target {
  targetUserId: string | null;
  eventId: string | null;
  inviteId: string | null;
  messageId: string | null;
}

async function resolveTarget(ctx: Ctx, fields: Fields): Promise<Target> {
  const messageId = uuidField(fields, 'messageId');
  if (messageId) {
    const message = unwrap(
      await ctx.admin
        .from('corra_messages')
        .select('author_id, event_id, invite_id')
        .eq('id', messageId)
        .maybeSingle<{ author_id: string; event_id: string | null; invite_id: string | null }>(),
    );
    if (!message) throw new CorraError(404, 'invalid_body');
    return { targetUserId: message.author_id, eventId: message.event_id, inviteId: message.invite_id, messageId };
  }
  const eventId = uuidField(fields, 'eventId');
  const inviteId = uuidField(fields, 'inviteId');
  let targetUserId = uuidField(fields, 'targetUserId');
  if (!targetUserId && eventId) {
    const event = unwrap(
      await ctx.admin.from('corra_events').select('creator_id').eq('id', eventId).maybeSingle<{ creator_id: string }>(),
    );
    targetUserId = event?.creator_id ?? null;
  }
  if (!targetUserId && !eventId && !inviteId) throw new CorraError(400, 'invalid_body');
  return { targetUserId, eventId, inviteId, messageId: null };
}

async function contextOf(ctx: Ctx, target: Target): Promise<unknown[]> {
  if (!target.eventId && !target.inviteId) return [];
  const column = target.eventId ? 'event_id' : 'invite_id';
  const rows = unwrap(
    await ctx.admin
      .from('corra_messages')
      .select('id, author_id, body, created_at')
      .eq(column, target.eventId ?? target.inviteId ?? '')
      .order('created_at', { ascending: false })
      .limit(20),
  );
  return rows ?? [];
}

export async function report(ctx: Ctx, fields: Fields): Promise<Record<string, unknown>> {
  const reason = fields.get('reason');
  const details = optionalText(fields, 'details', 500);
  if (!isReportReason(reason) || details === undefined) throw new CorraError(400, 'invalid_body');
  const target = await resolveTarget(ctx, fields);
  if (target.targetUserId === ctx.userId) throw new CorraError(400, 'invalid_body');
  const severity = severityOf(reason);
  const created = unwrap(
    await ctx.admin
      .from('corra_reports')
      .insert({
        reporter_id: ctx.userId,
        target_user_id: target.targetUserId,
        event_id: target.eventId,
        invite_id: target.inviteId,
        message_id: target.messageId,
        reason,
        details,
        context: await contextOf(ctx, target),
        severity,
        due_at: reviewDueAt(ctx.now).toISOString(),
      })
      .select('id')
      .single<{ id: string }>(),
  );
  if (!created) throw new CorraError(500, 'unexpected');
  if (severity === 'high' && target.targetUserId) {
    await ctx.admin
      .from('corra_profiles')
      .update({ status: 'suspended' })
      .eq('user_id', target.targetUserId)
      .eq('status', 'active');
  }
  return { reportId: created.id, severity };
}
