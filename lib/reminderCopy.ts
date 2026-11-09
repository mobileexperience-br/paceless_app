import { comboIdForDays, trainingDayCombos, type Weekday } from '@/lib/trainingDayCombos';
import type { OnboardingAnswers } from '@/types/onboarding';

const reminderTitle = 'Hoje é dia de treino';

const reminderBodies = [
  'Seu treino de hoje está te esperando. No seu ritmo.',
  'Um passo de cada vez. Bora para o treino de hoje?',
  'Seu plano está pronto para hoje. Quando der, é só começar.',
];

const runDaysNote = 'Avisamos nos dias de corrida do seu plano';

const dayNames = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

export function reminderMessage(day: Weekday): { title: string; body: string } {
  return { title: reminderTitle, body: reminderBodies[day % reminderBodies.length] ?? '' };
}

function joinDayNames(days: readonly Weekday[]): string {
  const names = days.map((day, index) => {
    const name = dayNames[day - 1] ?? '';
    return index === 0 ? name : name.toLowerCase();
  });
  const last = names.pop() ?? '';
  return names.length === 0 ? last : `${names.join(', ')} e ${last}`;
}

export function trainingDaysLabel(days: readonly Weekday[]): string {
  if (days.length === 0) return 'Nenhum dia definido';
  const comboId = comboIdForDays(days);
  const label = trainingDayCombos.find((combo) => combo.id === comboId)?.label;
  return label ?? joinDayNames(days);
}

const multiDayFrequencies: readonly OnboardingAnswers['daysPerWeek'][] = ['four', 'five_plus'];

export function reminderDaysNote(daysPerWeek: OnboardingAnswers['daysPerWeek'] | null): string | null {
  return daysPerWeek !== null && multiDayFrequencies.includes(daysPerWeek) ? runDaysNote : null;
}

export const noPlanReminderMessage = 'Gere seu plano para receber lembretes.';
