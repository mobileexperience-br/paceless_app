import { isWithinLimit, limitFor, type CorraTier, type LimitKey } from '../_shared/corra/limits.ts';
import { containsBlockedTerm } from '../_shared/corra/wordFilter.ts';
import { CorraError, unwrap, type Ctx } from './context.ts';

export interface CorraProfileRow {
  user_id: string;
  city_id: number;
  status: string;
  verified_phone: boolean;
}

export async function requireActiveProfile(ctx: Ctx, userId = ctx.userId): Promise<CorraProfileRow> {
  const row = unwrap(
    await ctx.admin
      .from('corra_profiles')
      .select('user_id, city_id, status, verified_phone')
      .eq('user_id', userId)
      .maybeSingle<CorraProfileRow>(),
  );
  if (!row || row.status !== 'active') throw new CorraError(403, 'not_active');
  const adult: unknown = unwrap(await ctx.admin.rpc('corra_is_adult', { p_user: userId }));
  if (adult !== true) throw new CorraError(403, 'not_adult');
  return row;
}

export async function tierOf(ctx: Ctx, userId = ctx.userId): Promise<CorraTier> {
  const premium: unknown = unwrap(await ctx.admin.rpc('corra_is_premium', { p_user: userId }));
  return premium === true ? 'premium' : 'free';
}

export async function limitOf(ctx: Ctx, key: LimitKey, tier: CorraTier): Promise<number | null> {
  const row = unwrap(
    await ctx.admin.from('corra_limits').select('value').eq('key', key).eq('tier', tier).maybeSingle<{ value: number | null }>(),
  );
  if (!row) return limitFor(key, tier);
  return row.value;
}

export async function requireWithinLimit(ctx: Ctx, key: LimitKey, used: number, tier?: CorraTier): Promise<void> {
  const limit = await limitOf(ctx, key, tier ?? (await tierOf(ctx)));
  if (!isWithinLimit(used, limit)) {
    throw new CorraError(429, key === 'messages_per_10_min' ? 'rate_limited' : 'limit_reached');
  }
}

export async function requireNotBlocked(ctx: Ctx, otherIds: readonly string[]): Promise<void> {
  const others = otherIds.filter((id) => id !== ctx.userId);
  if (others.length === 0) return;
  const list = others.join(',');
  const rows = unwrap(
    await ctx.admin
      .from('corra_blocks')
      .select('blocker_id')
      .or(`and(blocker_id.eq.${ctx.userId},blocked_id.in.(${list})),and(blocked_id.eq.${ctx.userId},blocker_id.in.(${list}))`)
      .limit(1),
  );
  if (rows && rows.length > 0) throw new CorraError(403, 'blocked');
}

export function requireCleanText(...texts: (string | null)[]): void {
  if (texts.some((text) => text !== null && containsBlockedTerm(text))) {
    throw new CorraError(422, 'content_rejected');
  }
}
