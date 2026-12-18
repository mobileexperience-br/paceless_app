import { eventWindow, hasRoom, isPast, isWithinWindow } from '../_shared/corra/eventRules.ts';
import { weekStartInSaoPaulo } from '../_shared/corra/limits.ts';
import { parseEventInput, uuidField, type Fields } from '../_shared/corra/input.ts';
import { CorraError, countOf, unwrap, type Ctx } from './context.ts';
import { requireActiveProfile, requireCleanText, requireNotBlocked, requireWithinLimit, tierOf } from './guards.ts';
import { notify } from './push.ts';

interface EventRow {
  id: string;
  creator_id: string;
  city_id: number;
  title: string;
  starts_at: string;
  capacity: number;
  status: string;
}

export async function createEvent(ctx: Ctx, fields: Fields): Promise<Record<string, unknown>> {
  const profile = await requireActiveProfile(ctx);
  if (!profile.verified_phone) throw new CorraError(403, 'verification_required');
  const input = parseEventInput(fields);
  if (!input) throw new CorraError(400, 'invalid_body');
  if (!isWithinWindow(input.startsAt, ctx.now, eventWindow)) throw new CorraError(422, 'invalid_time');
  requireCleanText(input.title, input.neighborhood, input.meetingPoint);

  const tier = await tierOf(ctx);
  const future = countOf(
    await ctx.admin
      .from('corra_events')
      .select('id', { count: 'exact', head: true })
      .eq('creator_id', ctx.userId)
      .eq('status', 'scheduled')
      .gt('starts_at', ctx.now.toISOString()),
  );
  await requireWithinLimit(ctx, 'future_events_created', future, tier);
  const thisWeek = countOf(
    await ctx.admin
      .from('corra_events')
      .select('id', { count: 'exact', head: true })
      .eq('creator_id', ctx.userId)
      .gte('created_at', weekStartInSaoPaulo(ctx.now).toISOString()),
  );
  await requireWithinLimit(ctx, 'events_created_per_week', thisWeek, tier);

  const created = unwrap(
    await ctx.admin
      .from('corra_events')
      .insert({
        creator_id: ctx.userId,
        city_id: profile.city_id,
        title: input.title,
        neighborhood: input.neighborhood,
        meeting_point: input.meetingPoint,
        starts_at: input.startsAt.toISOString(),
        duration_min: input.durationMin,
        phase: input.phase,
        capacity: input.capacity,
        accessible_route: input.accessibleRoute,
        reference_workout: input.referenceWorkout,
      })
      .select('id')
      .single<{ id: string }>(),
  );
  if (!created) throw new CorraError(500, 'unexpected');
  unwrap(await ctx.admin.from('corra_event_participants').insert({ event_id: created.id, user_id: ctx.userId }).select('event_id'));

  const watchers = unwrap(
    await ctx.admin.from('corra_city_watch').select('user_id').eq('city_id', profile.city_id).limit(500),
  );
  const watcherIds = (watchers ?? []).map((row: { user_id: string }) => row.user_id);
  await notify(ctx, watcherIds, 'corra_event_updates', {
    title: 'Evento novo na sua cidade',
    body: input.title,
    route: `/corra/events/${created.id}`,
  });
  return { eventId: created.id };
}

export async function joinEvent(ctx: Ctx, fields: Fields): Promise<Record<string, unknown>> {
  const eventId = uuidField(fields, 'eventId');
  if (!eventId) throw new CorraError(400, 'invalid_body');
  await requireActiveProfile(ctx);
  const event = unwrap(
    await ctx.admin
      .from('corra_events')
      .select('id, creator_id, city_id, title, starts_at, capacity, status')
      .eq('id', eventId)
      .maybeSingle<EventRow>(),
  );
  if (!event || event.status !== 'scheduled' || isPast(new Date(event.starts_at), ctx.now)) {
    throw new CorraError(409, 'event_unavailable');
  }
  const participants = unwrap(
    await ctx.admin.from('corra_event_participants').select('user_id').eq('event_id', eventId),
  ) ?? [];
  const ids = participants.map((row: { user_id: string }) => row.user_id);
  if (ids.includes(ctx.userId)) return { eventId, joined: true };
  await requireNotBlocked(ctx, [event.creator_id, ...ids]);
  if (!hasRoom(ids.length, event.capacity)) throw new CorraError(409, 'event_full');

  const joined = unwrap(
    await ctx.admin
      .from('corra_event_participants')
      .select('event_id, corra_events!inner(starts_at, status)', { count: 'exact' })
      .eq('user_id', ctx.userId)
      .eq('corra_events.status', 'scheduled')
      .gt('corra_events.starts_at', ctx.now.toISOString()),
  ) ?? [];
  await requireWithinLimit(ctx, 'future_events_joined', joined.length);

  const result: unknown = unwrap(await ctx.admin.rpc('corra_join_event', { p_event: eventId, p_user: ctx.userId }));
  if (result === 'full') throw new CorraError(409, 'event_full');
  if (result !== 'joined') throw new CorraError(409, 'event_unavailable');

  await notify(ctx, [event.creator_id], 'corra_event_updates', {
    title: 'Alguém entrou no seu evento',
    body: event.title,
    route: `/corra/events/${eventId}`,
  });
  return { eventId, joined: true };
}
