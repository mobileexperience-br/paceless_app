import { textField, uuidField, type Fields } from '../_shared/corra/input.ts';
import { CorraError, unwrap, type Ctx } from './context.ts';
import { requireActiveProfile, requireCleanText, requireNotBlocked, requireWithinLimit } from './guards.ts';
import { notify } from './push.ts';

interface Thread {
  eventId: string | null;
  inviteId: string | null;
  recipients: string[];
  route: string;
  title: string;
}

async function eventThread(ctx: Ctx, eventId: string): Promise<Thread> {
  const event = unwrap(
    await ctx.admin.from('corra_events').select('title, status').eq('id', eventId).maybeSingle<{ title: string; status: string }>(),
  );
  if (!event || event.status === 'removed') throw new CorraError(409, 'event_unavailable');
  const rows = unwrap(
    await ctx.admin.from('corra_event_participants').select('user_id, muted').eq('event_id', eventId),
  ) ?? [];
  const members = rows as { user_id: string; muted: boolean }[];
  if (!members.some((row) => row.user_id === ctx.userId)) throw new CorraError(403, 'event_unavailable');
  await requireNotBlocked(ctx, members.map((row) => row.user_id));
  return {
    eventId,
    inviteId: null,
    recipients: members.filter((row) => !row.muted).map((row) => row.user_id),
    route: `/corra/events/${eventId}/board`,
    title: event.title,
  };
}

async function inviteThread(ctx: Ctx, inviteId: string): Promise<Thread> {
  const invite = unwrap(
    await ctx.admin
      .from('corra_invites')
      .select('sender_id, recipient_id, status')
      .eq('id', inviteId)
      .maybeSingle<{ sender_id: string; recipient_id: string; status: string }>(),
  );
  const parties = invite ? [invite.sender_id, invite.recipient_id] : [];
  if (!invite || !parties.includes(ctx.userId) || !['accepted', 'done'].includes(invite.status)) {
    throw new CorraError(403, 'invite_unavailable');
  }
  await requireNotBlocked(ctx, parties);
  return { eventId: null, inviteId, recipients: parties, route: `/corra/invites/${inviteId}/chat`, title: 'Nova mensagem' };
}

export async function postMessage(ctx: Ctx, fields: Fields): Promise<Record<string, unknown>> {
  const body = textField(fields, 'body', 1, 500);
  const eventId = uuidField(fields, 'eventId');
  const inviteId = uuidField(fields, 'inviteId');
  if (!body || (eventId === null) === (inviteId === null)) throw new CorraError(400, 'invalid_body');
  await requireActiveProfile(ctx);
  const thread = eventId ? await eventThread(ctx, eventId) : await inviteThread(ctx, inviteId ?? '');
  requireCleanText(body);

  const since = new Date(ctx.now.getTime() - 10 * 60_000).toISOString();
  const recent = unwrap(
    await ctx.admin.from('corra_messages').select('id').eq('author_id', ctx.userId).gte('created_at', since).limit(100),
  ) ?? [];
  await requireWithinLimit(ctx, 'messages_per_10_min', recent.length, 'free');

  const created = unwrap(
    await ctx.admin
      .from('corra_messages')
      .insert({ event_id: thread.eventId, invite_id: thread.inviteId, author_id: ctx.userId, body })
      .select('id, created_at')
      .single<{ id: string; created_at: string }>(),
  );
  if (!created) throw new CorraError(500, 'unexpected');
  if (thread.inviteId) {
    await ctx.admin.from('corra_invites').update({ last_message_at: created.created_at }).eq('id', thread.inviteId);
  }
  await notify(ctx, thread.recipients, 'corra_messages', {
    title: thread.title,
    body: body.length > 80 ? `${body.slice(0, 77)}...` : body,
    route: thread.route,
  });
  return { messageId: created.id, createdAt: created.created_at };
}
