import { isRecord } from '@/lib/activities';
import { supabase } from '@/lib/supabase';

export async function fetchPlanWorkoutCompleted(userPlanWorkoutId: string, activityId: string): Promise<boolean | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_plan_workouts')
    .select('status, activity_id')
    .eq('id', userPlanWorkoutId)
    .maybeSingle();
  if (error !== null || !isRecord(data)) return null;
  return data.status === 'completed' && data.activity_id === activityId;
}
