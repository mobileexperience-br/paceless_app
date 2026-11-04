import type { WeekWindow } from '@/lib/activityStats';
import { addDays } from '@/lib/planCalendar';
import type { PlanWeekStatus } from '@/types/planWeek';

export function planWeekWindow(status: PlanWeekStatus | null): WeekWindow | undefined {
  if (status === null || status.closed) return undefined;
  return {
    start: new Date(`${status.weekStartedOn}T00:00:00`),
    endExclusive: new Date(`${addDays(status.weekEndsOn, 1)}T00:00:00`),
  };
}
