import { hashPhone } from '../_shared/corra/phoneHash.ts';
import { CorraError, unwrap, type Ctx } from './context.ts';

export async function verifyPhone(ctx: Ctx, phone: string | null, confirmed: boolean): Promise<Record<string, unknown>> {
  if (!phone || !confirmed) throw new CorraError(422, 'phone_missing');
  if (!ctx.config.phonePepper) throw new CorraError(500, 'not_configured');
  const hash = await hashPhone(phone, ctx.config.phonePepper);
  if (!hash) throw new CorraError(422, 'phone_missing');
  const banned = unwrap(
    await ctx.admin.from('corra_banned_phones').select('phone_hash').eq('phone_hash', hash).maybeSingle(),
  );
  if (banned) {
    await ctx.admin.from('corra_profiles').update({ status: 'banned' }).eq('user_id', ctx.userId);
    throw new CorraError(403, 'phone_banned');
  }
  const updated = unwrap(
    await ctx.admin
      .from('corra_profiles')
      .update({ verified_phone: true, phone_hash: hash })
      .eq('user_id', ctx.userId)
      .select('user_id'),
  );
  if (!updated || updated.length === 0) throw new CorraError(403, 'not_active');
  return { verified: true };
}
