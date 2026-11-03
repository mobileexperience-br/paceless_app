import { isRecord } from '@/lib/activities';
import { supabase } from '@/lib/supabase';

export interface StoredOnServer {
  stored: boolean;
  linked: boolean;
}

export async function activityStoredOnServer(id: string): Promise<StoredOnServer | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('activities')
    .select('id, user_plan_workout_id')
    .eq('id', id)
    .maybeSingle();
  if (error !== null) return null;
  if (!isRecord(data)) return { stored: false, linked: false };
  return { stored: true, linked: typeof data.user_plan_workout_id === 'string' };
}

