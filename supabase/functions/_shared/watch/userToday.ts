import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

const FALLBACK_TIMEZONE = 'America/Sao_Paulo';

export function todayIn(timezone: string | null, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone ?? FALLBACK_TIMEZONE }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: FALLBACK_TIMEZONE }).format(now);
  }
}

export async function userToday(admin: SupabaseClient, userId: string): Promise<string> {
  const { data } = await admin
    .from('notification_settings')
    .select('timezone')
    .eq('user_id', userId)
    .maybeSingle<{ timezone: string | null }>();
  return todayIn(data?.timezone ?? null);
}
