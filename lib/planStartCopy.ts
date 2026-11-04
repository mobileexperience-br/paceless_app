import { formatLongDate } from '@/lib/planCalendar';

export function planStartsCopy(startsOn: string, attempt: number, weekNumber: number): string {
  const date = formatLongDate(startsOn).toLowerCase();
  return attempt > 1
    ? `Repetição da semana ${String(weekNumber)} começa em ${date}`
    : `Seu plano começa em ${date}`;
}
