import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

export type AdjustmentDecision = 'advance' | 'hold' | 'repeat' | 'regress' | 'pause';

export interface PlanAdjustment {
  id: string;
  decision: AdjustmentDecision;
  reason: string;
  weekNumber: number;
}

export interface AdaptationState {
  paused: boolean;
  adjustment: PlanAdjustment | null;
  nextDaySessionId: string | null;
}

export interface PainReport {
  sessionId: string;
  activityId: string | null;
  painLevel: number;
  alteredGait: boolean;
  stopped: boolean;
  nextDay: boolean;
}

const DECISIONS: readonly AdjustmentDecision[] = ['advance', 'hold', 'repeat', 'regress', 'pause'];

function isDecision(value: unknown): value is AdjustmentDecision {
  return typeof value === 'string' && (DECISIONS as readonly string[]).includes(value);
}

function client(): NonNullable<typeof supabase> {
  if (!supabase) throw new Error('Supabase não configurado.');
  return supabase;
}

function parseAdjustment(row: Record<string, unknown> | null): PlanAdjustment | null {
  if (row === null) return null;
  const decision = row['applied_decision'];
  const id = row['id'];
  const reason = row['reason'];
  const week = row['week_number'];
  if (!isDecision(decision) || typeof id !== 'string' || typeof reason !== 'string' || typeof week !== 'number') return null;
  return { id, decision, reason, weekNumber: week };
}

async function nextDaySession(userPlanId: string, yesterday: string): Promise<string | null> {
  const sessions = await withTimeout(
    client()
      .from('user_plan_workouts')
      .select('id, session_feedback(pain_next_day)')
      .eq('user_plan_id', userPlanId)
      .eq('status', 'completed')
      .eq('scheduled_date', yesterday)
      .limit(1)
      .maybeSingle(),
  );
  if (sessions.error) throw new Error(sessions.error.message);
  const row: unknown = sessions.data;
  if (typeof row !== 'object' || row === null) return null;
  const id: unknown = Reflect.get(row, 'id');
  const feedback: unknown = Reflect.get(row, 'session_feedback');
  const answered = Array.isArray(feedback) && feedback.some((item: unknown) => typeof item === 'object' && item !== null && Reflect.get(item, 'pain_next_day') === true);
  return typeof id === 'string' && !answered ? id : null;
}

export async function fetchAdaptation(yesterday: string): Promise<AdaptationState | null> {
  const plan = await withTimeout(
    client().from('user_plans').select('id, paused_at').eq('status', 'active').maybeSingle(),
  );
  if (plan.error) throw new Error(plan.error.message);
  const planRow: unknown = plan.data;
  if (typeof planRow !== 'object' || planRow === null) return null;
  const planId: unknown = Reflect.get(planRow, 'id');
  if (typeof planId !== 'string') return null;
  const latest = await withTimeout(
    client()
      .from('plan_adjustments')
      .select('id, applied_decision, reason, week_number')
      .eq('user_plan_id', planId)
      .eq('source', 'rule')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  if (latest.error) throw new Error(latest.error.message);
  return {
    paused: Reflect.get(planRow, 'paused_at') !== null,
    adjustment: parseAdjustment(latest.data),
    nextDaySessionId: await nextDaySession(planId, yesterday),
  };
}

export async function resumePlan(today: string): Promise<void> {
  const response = await withTimeout(client().rpc('resume_plan', { p_today: today }));
  if (response.error) throw new Error(response.error.message);
}

export async function savePainReport(report: PainReport): Promise<boolean> {
  const response = await withTimeout(
    client().from('session_feedback').insert({
      user_plan_workout_id: report.sessionId,
      activity_id: report.activityId,
      pain_level: report.painLevel,
      pain_altered_gait: report.alteredGait,
      pain_stopped: report.stopped,
      pain_next_day: report.nextDay,
    }),
  );
  return response.error === null;
}
