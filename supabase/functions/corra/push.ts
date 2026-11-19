import type { Ctx } from './context.ts';

export type PushPreference = 'corra_event_updates' | 'corra_messages' | 'corra_reminders';

export interface PushNotice {
  title: string;
  body: string;
  route: string;
}

async function optedOut(ctx: Ctx, userIds: readonly string[], preference: PushPreference): Promise<Set<string>> {
  const { data, error } = await ctx.admin
    .from('notification_settings')
    .select(`user_id, ${preference}`)
    .in('user_id', userIds);
  if (error || !Array.isArray(data)) return new Set(userIds);
  const off = new Set<string>();
  for (const row of data as Record<string, unknown>[]) {
    if (row[preference] === false && typeof row['user_id'] === 'string') off.add(row['user_id']);
  }
  return off;
}

async function sendOne(ctx: Ctx, userId: string, notice: PushNotice): Promise<void> {
  if (!ctx.config.pushSecret) return;
  await fetch(`${ctx.config.url}/functions/v1/push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-push-secret': ctx.config.pushSecret },
    body: JSON.stringify({ user_id: userId, title: notice.title, body: notice.body, data: { route: notice.route } }),
  }).catch((): undefined => undefined);
}

export async function notify(
  ctx: Ctx,
  userIds: readonly string[],
  preference: PushPreference,
  notice: PushNotice,
): Promise<void> {
  const targets = Array.from(new Set(userIds)).filter((id) => id !== ctx.userId);
  if (targets.length === 0) return;
  const off = await optedOut(ctx, targets, preference);
  await Promise.all(targets.filter((id) => !off.has(id)).map((id) => sendOne(ctx, id, notice)));
}
