import { onboardingOptions } from '@/types/onboarding';
import { personalLimits, sexOptions } from '@/types/personalData';
import type { ProfileRow } from '@/types/database';
import {
  defaultPreferences,
  distanceUnits,
  isValidMaxHeartRate,
  themePreferences,
} from '@/types/preferences';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function optionOrNull<T extends string>(options: readonly T[], value: unknown): T | null {
  const found = options.find((option) => option === value);
  return found ?? null;
}

function numberInRange(value: unknown, min: number, max: number): number | null {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

function weekdaysOrEmpty(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is number =>
      typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= 7,
  );
}

export function parseProfileRow(raw: unknown): ProfileRow | null {
  if (!isRecord(raw)) return null;
  const { id, created_at: createdAt, updated_at: updatedAt } = raw;
  if (typeof id !== 'string' || typeof createdAt !== 'string' || typeof updatedAt !== 'string') {
    return null;
  }
  return {
    id,
    name: textOrNull(raw['name']),
    avatar_path: textOrNull(raw['avatar_path']),
    goal: optionOrNull(onboardingOptions.goal, raw['goal']),
    level: optionOrNull(onboardingOptions.level, raw['level']),
    days_per_week: optionOrNull(onboardingOptions.daysPerWeek, raw['days_per_week']),
    training_days: weekdaysOrEmpty(raw['training_days']),
    strength: optionOrNull(onboardingOptions.strength, raw['strength']),
    onboarding_completed_at: textOrNull(raw['onboarding_completed_at']),
    distance_unit:
      optionOrNull(distanceUnits, raw['distance_unit']) ?? defaultPreferences.distanceUnit,
    theme: optionOrNull(themePreferences, raw['theme']) ?? defaultPreferences.theme,
    max_heart_rate: isValidMaxHeartRate(raw['max_heart_rate']) ? raw['max_heart_rate'] : null,
    birth_date: textOrNull(raw['birth_date']),
    sex: optionOrNull(sexOptions, raw['sex']),
    height_cm: numberInRange(raw['height_cm'], personalLimits.minHeightCm, personalLimits.maxHeightCm),
    weight_kg: numberInRange(raw['weight_kg'], personalLimits.minWeightKg, personalLimits.maxWeightKg),
    cpf: textOrNull(raw['cpf']),
    created_at: createdAt,
    updated_at: updatedAt,
  };
}

const sensitiveFields = { cpf: null, birth_date: null, sex: null, height_cm: null, weight_kg: null } as const;

export function withoutSensitiveFields(row: ProfileRow): ProfileRow {
  return { ...row, ...sensitiveFields };
}
