import { inviteWindow, isWithinWindow } from '../_shared/corra/eventRules.ts';
import { weekStartInSaoPaulo } from '../_shared/corra/limits.ts';
import { dateField, optionalText, textField, uuidField, type Fields } from '../_shared/corra/input.ts';
import { CorraError, countOf, unwrap, type Ctx } from './context.ts';
import { requireActiveProfile, requireCleanText, requireNotBlocked, requireWithinLimit } from './guards.ts';
import { notify } from './push.ts';

async function sharesCity(ctx: Ctx, cityId: number, senderCity: number): Promise<boolean> {
  if (cityId === senderCity) return true;
  const today = ctx.now.toISOString().slice(0, 10);
  const trips = unwrap(
    await ctx.admin
      .from('corra_trips')
      .select('id')
      .eq('user_id', ctx.userId)
      .eq('city_id', cityId)
      .lte('starts_on', today)
      .gte('ends_on', today)
      .limit(1),
  ) ?? [];
  return trips.length > 0;
}

export async function sendInvite(ctx: Ctx, fields: Fields): Promise<Record<string, unknown>> {
  const recipientId = uuidField(fields, 'recipientId');
  const startsAt = dateField(fields, 'startsAt');
  const meetingPoint = textField(fields, 'meetingPoint', 3, 140);
  const note = optionalText(fields, 'note', 200);
  if (!recipientId || !startsAt || !meetingPoint || note === undefined || recipientId === ctx.userId) {
    throw new CorraError(400, 'invalid_body');
  }
  if (!isWithinWindow(startsAt, ctx.now, inviteWindow)) throw new CorraError(422, 'invalid_time');
  const sender = await requireActiveProfile(ctx);
  const recipient = await requireActiveProfile(ctx, recipientId).catch((): never => {
    throw new CorraError(409, 'invite_unavailable');
  });
  await requireNotBlocked(ctx, [recipientId]);
  if (!(await sharesCity(ctx, recipient.city_id, sender.city_id))) throw new CorraError(422, 'different_city');
  requireCleanText(meetingPoint, note);

  const sentThisWeek = countOf(
    await ctx.admin
      .from('corra_invites')
      .select('id', { count: 'exact', head: true })
      .eq('sender_id', ctx.userId)
      .gte('created_at', weekStartInSaoPaulo(ctx.now).toISOString()),
  );
  await requireWithinLimit(ctx, 'invites_per_week', sentThisWeek);

  const pendingPair = countOf(
    await ctx.admin
      .from('corra_invites')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .or(
        `and(sender_id.eq.${ctx.userId},recipient_id.eq.${recipientId}),and(sender_id.eq.${recipientId},recipient_id.eq.${ctx.userId})`,
      ),
  );
  if (pendingPair > 0) throw new CorraError(409, 'limit_reached');

  const created = unwrap(
    await ctx.admin
      .from('corra_invites')
      .insert({
        sender_id: ctx.userId,
        recipient_id: recipientId,
        starts_at: startsAt.toISOString(),
        meeting_point: meetingPoint,
        city_id: recipient.city_id,
        note,
      })
      .select('id')
      .single<{ id: string }>(),
  );
  if (!created) throw new CorraError(500, 'unexpected');
  await notify(ctx, [recipientId], 'corra_event_updates', {
    title: 'Você recebeu um convite para correr',
    body: meetingPoint,
    route: `/corra/invites/${created.id}`,
  });
  return { inviteId: created.id };
}
