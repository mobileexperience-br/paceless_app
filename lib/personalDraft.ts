import {
  formatBirthDate,
  formatWeightKg,
  parseBirthDate,
  parseHeightCm,
  parseWeightKg,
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

export const emptyDraft: PersonalDraft = { birth: '', sex: null, height: '', weight: '' };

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
  const birth = birthText === '' ? null : parseBirthDate(birthText, today);
  const height = heightText === '' ? null : parseHeightCm(heightText);
  const weight = weightText === '' ? null : parseWeightKg(weightText);
  if (birthText !== '' && birth === null) {
    errors.birth = `Informe uma data válida (${String(personalLimits.minAge)} a ${String(personalLimits.maxAge)} anos).`;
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

export function hasErrors(errors: DraftErrors): boolean {
  return Object.keys(errors).length > 0;
}
