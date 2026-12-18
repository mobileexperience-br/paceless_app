import type { CorraPhase } from '@/types/corra';

export const corraPhases: readonly CorraPhase[] = ['walk_run', 'run_5k', 'run_10k', 'maintain'];

export const phaseLabels: Record<CorraPhase, string> = {
  walk_run: 'Caminhada e corrida',
  run_5k: 'Rumo aos 5 km',
  run_10k: 'Rumo aos 10 km',
  maintain: 'Manutenção',
};

const walkRunWeeks = 4;

export function isCorraPhase(value: unknown): value is CorraPhase {
  return corraPhases.some((phase) => phase === value);
}

export function phaseFor(level: string | null, currentWeek: number | null): CorraPhase {
  if (level === 'total_beginner') {
    return currentWeek !== null && currentWeek > walkRunWeeks ? 'run_5k' : 'walk_run';
  }
  if (level === 'intermediate') return 'run_10k';
  if (level === 'advanced') return 'maintain';
  return 'run_5k';
}

export function phaseLabel(phase: CorraPhase, planWeek: number | null): string {
  return planWeek === null ? phaseLabels[phase] : `${phaseLabels[phase]} · semana ${planWeek}`;
}
