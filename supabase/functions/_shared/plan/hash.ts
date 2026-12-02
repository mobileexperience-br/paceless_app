import { normalizeDays, pickRunDays } from './days.ts';
import { maxRunSessions } from './tables.ts';
import type { BuildPlanInput } from './types.ts';

export const GENERATOR_VERSION = 6;

export type SettingsInput = Pick<BuildPlanInput, 'goal' | 'level' | 'trainingDays' | 'strength' | 'tier'>;

export function runDaysFor(input: Pick<BuildPlanInput, 'level' | 'trainingDays'>): number[] {
  const trainingDays = normalizeDays(input.trainingDays);
  return pickRunDays(trainingDays, Math.min(trainingDays.length, maxRunSessions[input.level]));
}

export function settingsHash(input: SettingsInput): string {
  return [
    `v${GENERATOR_VERSION}`,
    input.goal,
    input.level,
    normalizeDays(input.trainingDays).join(','),
    input.strength,
    input.tier,
  ].join('|');
}
