import type { ActivePlan } from '@/types/training';

export interface EventDraft {
  title: string;
  date: string;
  time: string;
  neighborhood: string;
  meetingPoint: string;
  durationMin: number;
  capacity: number;
}

export type ReferenceWorkout = Record<string, string | number>;

export function maskTime(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export function maskDate(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function startsAtFrom(date: string, time: string): Date | null {
  const dateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time);
  if (!dateMatch || !timeMatch) return null;
  const [, day, month, year] = dateMatch;
  const [, hour, minute] = timeMatch;
  if (Number(hour) > 23 || Number(minute) > 59) return null;
  const iso = `${year ?? ''}-${month ?? ''}-${day ?? ''}T${hour ?? ''}:${minute ?? ''}:00-03:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  const check = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(parsed);
  return check === `${year ?? ''}-${month ?? ''}-${day ?? ''}` ? parsed : null;
}

export function draftProblem(draft: EventDraft, now: Date): string | null {
  if (draft.title.trim().length < 3) return 'Dê um título com ao menos 3 letras.';
  if (draft.neighborhood.trim().length < 2) return 'Informe o bairro.';
  if (draft.meetingPoint.trim().length < 3) return 'Informe um ponto de encontro público.';
  const startsAt = startsAtFrom(draft.date, draft.time);
  if (!startsAt) return 'Informe data e horário válidos.';
  const delta = startsAt.getTime() - now.getTime();
  if (delta < 2 * 3_600_000 || delta > 30 * 86_400_000) return 'O evento precisa ser entre 2 horas e 30 dias a partir de agora.';
  if (draft.capacity < 3 || draft.capacity > 20) return 'Capacidade entre 3 e 20 pessoas.';
  return null;
}

export function referenceWorkoutFor(plan: ActivePlan | null, day: string): ReferenceWorkout | null {
  if (!plan) return null;
  const session = plan.weeks
    .flatMap((week) => week.sessions)
    .find((item) => item.date === day && item.workout.kind === 'run');
  if (!session) return null;
  const reference: ReferenceWorkout = { title: session.workout.title };
  if (session.workout.target_duration_minutes !== null) reference['minutes'] = session.workout.target_duration_minutes;
  if (session.workout.target_distance_meters !== null) reference['meters'] = session.workout.target_distance_meters;
  return reference;
}
