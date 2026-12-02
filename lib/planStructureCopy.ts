import { effectiveRunDays } from '@/lib/planRunDays';
import type { TrainingDayComboId } from '@/lib/trainingDayCombos';
import type { OnboardingAnswers } from '@/types/onboarding';

interface PlanStructureInput {
  trainingDays: TrainingDayComboId | null;
  strength: OnboardingAnswers['strength'] | null;
  level: OnboardingAnswers['level'] | null;
}

const shortDayNames: Readonly<Record<number, string>> = {
  1: 'seg',
  2: 'ter',
  3: 'qua',
  4: 'qui',
  5: 'sex',
  6: 'sáb',
  7: 'dom',
};

const dayNames: Readonly<Record<number, string>> = {
  1: 'segunda',
  2: 'terça',
  3: 'quarta',
  4: 'quinta',
  5: 'sexta',
  6: 'sábado',
  7: 'domingo',
};

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1) ?? ''}`;
}

export function strengthDaysFor(runDays: readonly number[]): number[] {
  const longDay = runDays.at(-1);
  const candidates = runDays.filter((day) => day !== longDay);
  return candidates.filter((_, index) => index === 0 || index === 2);
}

function strengthLine(strengthDays: readonly number[]): string {
  const names = strengthDays.map((day) => dayNames[day] ?? '');
  if (names.length === 1) return `Fortalecimento curto junto do treino de ${names[0] ?? ''}.`;
  return `Fortalecimento curto junto dos treinos de ${joinNames(names)}.`;
}

export function planStructureLines({ trainingDays, strength, level }: PlanStructureInput): string[] {
  if (trainingDays === null) return [];
  const runDays = effectiveRunDays(trainingDays);
  const lines = [
    `${String(runDays.length)} treinos de corrida por semana (${joinNames(runDays.map((day) => shortDayNames[day] ?? ''))}).`,
  ];
  const strengthDays = strength === 'yes' ? strengthDaysFor(runDays) : [];
  if (strengthDays.length > 0) lines.push(strengthLine(strengthDays));
  if (level === 'total_beginner' || level === 'beginner') {
    lines.push('Cada corrida alterna trotes e caminhadas — é assim que se começa.');
  }
  lines.push('Você pode mudar dias e fortalecimento em Configurações do plano.');
  return lines;
}
