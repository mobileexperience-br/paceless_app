import type { PersonalDraft } from '@/lib/personalDraft';
import type { PersonalData } from '@/types/personalData';

export type PersonalField = 'birth' | 'sex' | 'height' | 'weight';

export const personalFieldOrder: readonly PersonalField[] = ['birth', 'sex', 'height', 'weight'];

function isFieldEmpty(draft: PersonalDraft, field: PersonalField): boolean {
  if (field === 'sex') return draft.sex === null;
  return draft[field].trim() === '';
}

export function missingPersonalFields(draft: PersonalDraft): PersonalField[] {
  return personalFieldOrder.filter((field) => isFieldEmpty(draft, field));
}

export function nextEmptyField(draft: PersonalDraft): PersonalField | null {
  return missingPersonalFields(draft)[0] ?? null;
}

export function isPersonalComplete(data: PersonalData | null): boolean {
  if (data === null) return false;
  return data.birth_date !== null && data.sex !== null && data.height_cm !== null && data.weight_kg !== null;
}
