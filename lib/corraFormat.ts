import type { DayPeriod } from '@/types/corra';

const timeZone = 'America/Sao_Paulo';

export const periodLabels: Record<DayPeriod, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  evening: 'Noite',
};

function hourInSaoPaulo(date: Date): number {
  return Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(date));
}

export function periodOf(date: Date): DayPeriod {
  const hour = hourInSaoPaulo(date);
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export function formatEventDate(date: Date): string {
  const day = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', timeZone }).format(date);
  const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone }).format(date);
  return `${day} · ${time}`;
}

export function spokenEventDate(date: Date): string {
  const day = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(date);
  const hour = hourInSaoPaulo(date);
  const minute = Number(new Intl.DateTimeFormat('en-US', { minute: 'numeric', timeZone }).format(date));
  const hourText = hour === 1 ? '1 hora' : `${hour} horas`;
  return minute === 0 ? `${day}, às ${hourText}` : `${day}, às ${hourText} e ${minute} minutos`;
}

export function spokenDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} minutos`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourText = hours === 1 ? '1 hora' : `${hours} horas`;
  return rest === 0 ? hourText : `${hourText} e ${rest} minutos`;
}

export function isoDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(date);
}
