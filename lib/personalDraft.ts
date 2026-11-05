import {
  checkBirthDate,
  formatBirthDate,
  formatWeightKg,
  parseHeightCm,
  parseWeightKg,
  type BirthDateCheck,
} from '@/lib/personalData';
import type { PersonalPatch } from '@/lib/personalDataSave';
import type { PersonalData, Sex } from '@/types/personalData';
import { personalLimits } from '@/types/personalData';

export interface PersonalDraft {
  birth: string;
  sex: Sex | null;
  height: string;
  weight: string;
}

export interface DraftErrors {
  birth?: string;
  height?: string;
  weight?: string;
}

type BirthDateError = Exclude<BirthDateCheck['status'], 'valid'>;

export const emptyDraft: PersonalDraft = { birth: '', sex: null, height: '', weight: '' };

const birthDateMessages: Record<BirthDateError, string> = {
  impossible: 'Informe uma data válida.',
  out_of_range: `A idade deve estar entre ${String(personalLimits.minAge)} e ${String(personalLimits.maxAge)} anos.`,
};

export function draftFromProfile(data: PersonalData | null): PersonalDraft {
  if (!data) return emptyDraft;
  return {
    birth: data.birth_date === null ? '' : formatBirthDate(data.birth_date),
    sex: data.sex,
    height: data.height_cm === null ? '' : String(data.height_cm),
    weight: data.weight_kg === null ? '' : formatWeightKg(data.weight_kg),
  };
}

export function buildPatch(draft: PersonalDraft, today: Date = new Date()): { patch: PersonalPatch; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const birthText = draft.birth.trim();
  const heightText = draft.height.trim();
  const weightText = draft.weight.trim();
  const birthCheck = birthText === '' ? null : checkBirthDate(birthText, today);
  const birth = birthCheck?.status === 'valid' ? birthCheck.iso : null;
  const height = heightText === '' ? null : parseHeightCm(heightText);
  const weight = weightText === '' ? null : parseWeightKg(weightText);
  if (birthCheck !== null && birthCheck.status !== 'valid') {
    errors.birth = birthDateMessages[birthCheck.status];
  }
  if (heightText !== '' && height === null) {
    errors.height = `Informe a altura em cm, entre ${String(personalLimits.minHeightCm)} e ${String(personalLimits.maxHeightCm)}.`;
  }
  if (weightText !== '' && weight === null) {
    errors.weight = `Informe o peso em kg, entre ${String(personalLimits.minWeightKg)} e ${String(personalLimits.maxWeightKg)}.`;
  }
  return {
    patch: { birth_date: birth, sex: draft.sex, height_cm: height, weight_kg: weight },
    errors,
  };
}

export function withoutError(errors: DraftErrors, field: keyof DraftErrors): DraftErrors {
  const next: DraftErrors = {};
  if (field !== 'birth' && errors.birth !== undefined) next.birth = errors.birth;
  if (field !== 'height' && errors.height !== undefined) next.height = errors.height;
  if (field !== 'weight' && errors.weight !== undefined) next.weight = errors.weight;
  return next;
}

export function hasErrors(errors: DraftErrors): boolean {
  return Object.keys(errors).length > 0;
}
