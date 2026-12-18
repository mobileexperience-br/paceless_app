import { CorraError, unwrap, type Ctx } from './context.ts';
import { notify } from './push.ts';

interface DueEvent {
  id: string;
  title: string;
}

async function participantsOf(ctx: Ctx, eventId: string): Promise<string[]> {
  const rows = unwrap(await ctx.admin.from('corra_event_participants').select('user_id').eq('event_id', eventId)) ?? [];
  return rows.map((row: { user_id: string }) => row.user_id);
}

async function claim(ctx: Ctx, rpc: string): Promise<DueEvent[]> {
  const rows: unknown = unwrap(await ctx.admin.rpc(rpc));
  if (!Array.isArray(rows)) throw new CorraError(500, 'unexpected');
  return rows.filter(
    (row): row is DueEvent => typeof row === 'object' && row !== null && typeof row.id === 'string' && typeof row.title === 'string',
  );
}

export async function dispatchReminders(ctx: Ctx): Promise<Record<string, unknown>> {
  const reminders = await claim(ctx, 'corra_claim_reminders');
  for (const event of reminders) {
    await notify(ctx, await participantsOf(ctx, event.id), 'corra_reminders', {
      title: 'Seu evento começa em breve',
      body: event.title,
      route: `/corra/events/${event.id}`,
    });
  }
  const checkins = await claim(ctx, 'corra_claim_checkins');
  for (const event of checkins) {
    await notify(ctx, await participantsOf(ctx, event.id), 'corra_reminders', {
      title: 'Como foi a corrida?',
      body: 'Confirme presença e vincule sua atividade.',
      route: `/corra/events/${event.id}/checkin`,
    });
  }
  return { reminders: reminders.length, checkins: checkins.length };
}
