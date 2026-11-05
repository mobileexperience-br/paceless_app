import {
  checkBirthDate,
  checkHeightCm,
  checkWeightKg,
  formatBirthDate,
  formatWeightKg,
  type BirthDateCheck,
} from '@/lib/personalData';
import type { PersonalPatch } from '@/lib/personalDataSave';
import type { FieldRejection } from '@/lib/personalSaveError';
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

const heightMessages = {
  format: 'Informe a altura em cm, com três dígitos (ex.: 170).',
  out_of_range: `A altura deve estar entre ${String(personalLimits.minHeightCm)} e ${String(personalLimits.maxHeightCm)} cm.`,
};

const weightMessages = {
  format: 'Use no máximo uma casa decimal.',
  malformed: 'Informe o peso em kg, ex.: 65,5',
  out_of_range: `O peso deve estar entre ${String(personalLimits.minWeightKg)} e ${String(personalLimits.maxWeightKg)} kg.`,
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

export function changedFields(next: PersonalDraft, baseline: PersonalDraft): Partial<PersonalDraft> {
  const edits: Partial<PersonalDraft> = {};
  if (next.birth !== baseline.birth) edits.birth = next.birth;
  if (next.sex !== baseline.sex) edits.sex = next.sex;
  if (next.height !== baseline.height) edits.height = next.height;
  if (next.weight !== baseline.weight) edits.weight = next.weight;
  return edits;
}

export function buildPatch(
  draft: PersonalDraft,
  baseline: PersonalDraft,
  today: Date = new Date(),
): { patch: PersonalPatch; errors: DraftErrors } {
  const patch: PersonalPatch = {};
  const errors: DraftErrors = {};
  const edited = changedFields(draft, baseline);

  if (edited.birth !== undefined) {
    const birthText = edited.birth.trim();
    const check = birthText === '' ? null : checkBirthDate(birthText, today);
    if (check === null) patch.birth_date = null;
    else if (check.status === 'valid') patch.birth_date = check.iso;
    else errors.birth = birthDateMessages[check.status];
  }
  if (edited.sex !== undefined) patch.sex = edited.sex;
  if (edited.height !== undefined) {
    const heightText = edited.height.trim();
    const check = heightText === '' ? null : checkHeightCm(heightText);
    if (check === null) patch.height_cm = null;
    else if (check.status === 'valid') patch.height_cm = check.value;
    else errors.height = heightMessages[check.status];
  }
  if (edited.weight !== undefined) {
    const weightText = edited.weight.trim();
    const check = weightText === '' ? null : checkWeightKg(weightText);
    if (check === null) patch.weight_kg = null;
    else if (check.status === 'valid') patch.weight_kg = check.value;
    else errors.weight = weightMessages[check.status];
  }
  return { patch, errors };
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

export function draftErrorsFor(rejection: FieldRejection): DraftErrors {
  if (rejection === 'birth_date_out_of_range') return { birth: birthDateMessages.out_of_range };
  if (rejection === 'height_out_of_range') return { height: heightMessages.out_of_range };
  return { weight: weightMessages.out_of_range };
}
