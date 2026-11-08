import { isoDaysFrom } from '@/lib/reminderTime';
import type { Weekday } from '@/lib/trainingDayCombos';
import type { ActivePlan, UserPlanWorkoutStatus, WorkoutKind } from '@/types/training';

export interface RunSlot {
  date: string;
  kind: WorkoutKind;
  status: UserPlanWorkoutStatus;
}

export function isoWeekdayOf(date: string): number {
  const sundayBased = new Date(`${date}T00:00:00Z`).getUTCDay();
  return sundayBased === 0 ? 7 : sundayBased;
}

export function runSlotsOf(plan: ActivePlan | null): RunSlot[] {
  if (plan === null) return [];
  const week = plan.weeks.find((item) => item.weekNumber === plan.currentWeek);
  return (week?.sessions ?? []).map((session) => ({
    date: session.date,
    kind: session.workout.kind,
    status: session.status,
  }));
}

export function reminderDaysFor(slots: readonly RunSlot[]): Weekday[] {
  const runDays = slots
    .filter((slot) => slot.kind === 'run' && slot.status !== 'cancelled')
    .map((slot) => isoWeekdayOf(slot.date));
  return isoDaysFrom(runDays);
}
