import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { fieldsOf } from './rows.ts';

export const FORCE_COOLDOWN_MS = 60_000;

export async function forceCooldownActive(admin: SupabaseClient, userId: string, nowMs: number): Promise<boolean> {
  const result = await admin
    .from('user_plans')
    .select('created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (result.error) throw new Error('query failed');
  const createdAt = fieldsOf(result.data).get('created_at');
  if (typeof createdAt !== 'string') return false;
  return nowMs - Date.parse(createdAt) < FORCE_COOLDOWN_MS;
}
