import { uuidField, type Fields } from '../_shared/corra/input.ts';
import { CorraError, unwrap, type Ctx } from './context.ts';
import { requireActiveProfile } from './guards.ts';
import { notify } from './push.ts';

type Decision = 'accepted' | 'declined' | 'cancelled';

interface InviteRow {
  sender_id: string;
  recipient_id: string;
  status: string;
}

function decisionOf(fields: Fields): Decision | null {
  const value = fields.get('decision');
  return value === 'accepted' || value === 'declined' || value === 'cancelled' ? value : null;
}

function isAllowed(invite: InviteRow, userId: string, decision: Decision): boolean {
  if (decision === 'cancelled') return userId === invite.sender_id && ['pending', 'accepted'].includes(invite.status);
  return userId === invite.recipient_id && invite.status === 'pending';
}

export async function respondInvite(ctx: Ctx, fields: Fields): Promise<Record<string, unknown>> {
  const inviteId = uuidField(fields, 'inviteId');
  const decision = decisionOf(fields);
  if (!inviteId || !decision) throw new CorraError(400, 'invalid_body');
  await requireActiveProfile(ctx);
  const invite = unwrap(
    await ctx.admin
      .from('corra_invites')
      .select('sender_id, recipient_id, status')
      .eq('id', inviteId)
      .maybeSingle<InviteRow>(),
  );
  if (!invite || !isAllowed(invite, ctx.userId, decision)) throw new CorraError(409, 'invite_unavailable');
  unwrap(
    await ctx.admin
      .from('corra_invites')
      .update({ status: decision })
      .eq('id', inviteId)
      .eq('status', invite.status)
      .select('id'),
  );
  const other = ctx.userId === invite.sender_id ? invite.recipient_id : invite.sender_id;
  const titles: Record<Decision, string> = {
    accepted: 'Seu convite foi aceito',
    declined: 'Seu convite foi recusado',
    cancelled: 'Um convite foi cancelado',
  };
  await notify(ctx, [other], 'corra_event_updates', {
    title: titles[decision],
    body: 'Toque para ver os detalhes.',
    route: `/corra/invites/${inviteId}`,
  });
  return { inviteId, status: decision };
}
