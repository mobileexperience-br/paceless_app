import { addDays, formatDayCaption, mondayOf, weekdayName } from '@/lib/planCalendar';
import type {
  ActivePlan,
  PlanSession,
  PlanSessionState,
  PlanWeek,
  PlanWorkout,
  UserPlanWorkoutStatus,
  WorkoutIntensity,
} from '@/types/training';

const SECONDS_PER_MINUTE = 60;
const openStates: readonly PlanSessionState[] = ['today', 'pending', 'missed', 'in_progress', 'interrupted'];

export interface WeekDay {
  date: string;
  label: string;
  caption: string;
  sessions: PlanSession[];
}

export function sessionState(
  status: UserPlanWorkoutStatus,
  date: string,
  today: string,
): PlanSessionState {
  if (status === 'completed') return 'completed';
  if (status === 'in_progress' || status === 'paused') return 'in_progress';
  if (status === 'interrupted') return 'interrupted';
  if (status === 'cancelled') return 'cancelled';
  if (date < today) return 'missed';
  if (date === today) return 'today';
  return 'pending';
}

export function stateOn(session: PlanSession, today: string): PlanSessionState {
  return sessionState(session.status, session.date, today);
}

function sortedSessions(plan: ActivePlan): PlanSession[] {
  return plan.weeks
    .flatMap((week) => week.sessions)
    .sort((a, b) => a.date.localeCompare(b.date) || a.workout.position - b.workout.position);
}

export function weekStartDate(plan: ActivePlan, week: PlanWeek): string {
  if (week.weekNumber === plan.currentWeek) return plan.currentWeekStartedOn;
  const earliest = week.sessions.map((session) => session.date).sort()[0];
  if (earliest !== undefined) return mondayOf(earliest);
  return addDays(plan.currentWeekStartedOn, (week.weekNumber - plan.currentWeek) * 7);
}

export function currentWeekNumber(plan: ActivePlan): number {
  return plan.currentWeek;
}

export function isPlanLocked(plan: ActivePlan): boolean {
  return plan.tier === 'free' && plan.fullWeeks > plan.weeks.length;
}

export function isRunSession(session: PlanSession): boolean {
  return session.workout.kind === 'run';
}

export function nextSession(plan: ActivePlan, today: string): PlanSession | null {
  return sortedSessions(plan).find((session) => isRunSession(session) && isOpenSession(plan, session, today) && stateOn(session, today) !== 'missed') ?? null;
}

export function hasNextWeek(plan: ActivePlan): boolean {
  return plan.weeks.some((week) => week.weekNumber === plan.currentWeek + 1);
}

export function startableRunToday(plan: ActivePlan | null, today: string): PlanSession | null {
  if (plan === null) return null;
  return (
    todaySessions(plan, today).find(
      (session) => isRunSession(session) && canStartSession(plan, session, today),
    ) ?? null
  );
}

export function isSessionCurrent(plan: ActivePlan, session: PlanSession): boolean {
  return session.weekNumber === plan.currentWeek && session.attempt === plan.currentAttempt;
}

function isOpenSession(plan: ActivePlan, session: PlanSession, today: string): boolean {
  return openStates.includes(stateOn(session, today)) && isSessionCurrent(plan, session);
}

export function canStartSession(plan: ActivePlan, session: PlanSession, today: string): boolean {
  return session.date <= today && isOpenSession(plan, session, today);
}

export function todaySessions(plan: ActivePlan, today: string): PlanSession[] {
  return sortedSessions(plan).filter((session) => session.date === today);
}

export function findSession(plan: ActivePlan, sessionId: string): PlanSession | null {
  return sortedSessions(plan).find((session) => session.id === sessionId) ?? null;
}

export function findWeek(plan: ActivePlan, weekNumber: number): PlanWeek | null {
  return plan.weeks.find((week) => week.weekNumber === weekNumber) ?? null;
}

export function countRunSessions(sessions: readonly PlanSession[]): { done: number; total: number } {
  const runs = sessions.filter((session) => isRunSession(session) && session.status !== 'cancelled');
  return {
    done: runs.filter((session) => session.status === 'completed').length,
    total: runs.length,
  };
}

export function planProgress(plan: ActivePlan): { done: number; total: number } {
  return countRunSessions(sortedSessions(plan));
}

const FIRST_WEEK = 1;

export function planStartsOn(plan: ActivePlan, today: string): string | null {
  if (plan.currentWeek !== FIRST_WEEK) return null;
  const firstDate = (findWeek(plan, FIRST_WEEK)?.sessions ?? [])
    .filter((session) => session.attempt === plan.currentAttempt)
    .map((session) => session.date)
    .sort()
    .at(0);
  return firstDate !== undefined && firstDate > today ? firstDate : null;
}

export function currentWeekRunCounts(plan: ActivePlan): { eligible: number; completed: number } {
  const week = findWeek(plan, plan.currentWeek);
  const sessions = (week?.sessions ?? []).filter((session) => session.attempt === plan.currentAttempt);
  const counts = countRunSessions(sessions);
  return { eligible: counts.total, completed: counts.done };
}

export function weekDays(week: PlanWeek, anchorDate: string): WeekDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(anchorDate, index);
    return {
      date,
      label: weekdayName(date),
      caption: formatDayCaption(date),
      sessions: week.sessions.filter((session) => session.date === date),
    };
  });
}

export function formatStepDuration(seconds: number): string {
  if (seconds < SECONDS_PER_MINUTE) return `${String(seconds)} s`;
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const rest = seconds % SECONDS_PER_MINUTE;
  return rest === 0 ? `${String(minutes)} min` : `${String(minutes)} min ${String(rest)} s`;
}

export function formatKilometers(meters: number): string {
  const kilometers = meters / 1000;
  const value = Number.isInteger(kilometers) ? String(kilometers) : kilometers.toFixed(1).replace('.', ',');
  return `${value} km`;
}

export function distanceTargetLabel(workout: Pick<PlanWorkout, 'target_distance_meters'>): string | null {
  const meters = workout.target_distance_meters;
  return meters !== null && meters > 0 ? formatKilometers(meters) : null;
}

export function sessionTargetLabel(
  workout: Pick<PlanWorkout, 'target_distance_meters' | 'target_duration_minutes'>,
): string | null {
  const distance = distanceTargetLabel(workout);
  if (distance !== null) return distance;
  const minutes = workout.target_duration_minutes;
  if (minutes !== null && minutes > 0) return `${String(minutes)} min`;
  return null;
}

const intensityLabels: Record<WorkoutIntensity, string> = {
  easy: 'Leve',
  moderate: 'Moderada',
  hard: 'Forte',
};

export function intensityLabel(intensity: WorkoutIntensity | null): string | null {
  return intensity === null ? null : intensityLabels[intensity];
}

export function sessionMetaLabel(
  workout: Pick<PlanWorkout, 'target_distance_meters' | 'target_duration_minutes' | 'intensity'>,
): string | null {
  const parts = [sessionTargetLabel(workout), intensityLabel(workout.intensity)].filter(
    (part): part is string => part !== null,
  );
  return parts.length === 0 ? null : parts.join(' · ');
}

export function zoneLabel(zone: number | null): string | null {
  return zone === null ? null : `Zona ${String(zone)}`;
}
