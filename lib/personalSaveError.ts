export type FieldRejection = 'birth_date_out_of_range' | 'height_out_of_range' | 'weight_out_of_range';

export type PersonalSaveResult =
  | 'saved'
  | 'cpf_rejected'
  | 'cpf_locked'
  | 'offline'
  | 'failed'
  | 'sex_invalid'
  | 'uncertain'
  | FieldRejection;

export type ResolvedSaveResult = Exclude<PersonalSaveResult, 'uncertain'>;

const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';
const NETWORK_MARKERS = ['network', 'fetch', 'timeout'];
const BIRTH_DATE_TRIGGER = 'birth_date_out_of_range';

const constraintResults: readonly (readonly [string, PersonalSaveResult])[] = [
  ['profiles_birth_date_floor_check', 'birth_date_out_of_range'],
  ['profiles_height_cm_check', 'height_out_of_range'],
  ['profiles_weight_kg_check', 'weight_out_of_range'],
  ['profiles_sex_check', 'sex_invalid'],
  ['profiles_cpf_check', 'cpf_rejected'],
];

interface DatabaseError {
  code?: string;
  message?: string;
}

export function isFieldRejection(result: PersonalSaveResult): result is FieldRejection {
  return result === 'birth_date_out_of_range' || result === 'height_out_of_range' || result === 'weight_out_of_range';
}

function isNetworkMessage(message: string | undefined): boolean {
  const text = message?.toLowerCase() ?? '';
  return NETWORK_MARKERS.some((marker) => text.includes(marker));
}

function constraintResult(message: string | undefined): PersonalSaveResult | null {
  const text = message ?? '';
  const match = constraintResults.find(([constraint]) => text.includes(constraint));
  return match ? match[1] : null;
}

export function classifySaveError(error: DatabaseError): PersonalSaveResult {
  if (error.message?.includes('cpf_locked')) return 'cpf_locked';
  if (error.message?.includes('cpf_rejected')) return 'cpf_rejected';
  if (error.message?.includes(BIRTH_DATE_TRIGGER)) return 'birth_date_out_of_range';
  if (error.code === UNIQUE_VIOLATION) return 'cpf_rejected';
  if (error.code === CHECK_VIOLATION) return constraintResult(error.message) ?? 'failed';
  if (!error.code && isNetworkMessage(error.message)) return 'offline';
  return 'failed';
}

export function isTimeoutError(caught: unknown): boolean {
  return caught instanceof Error && caught.message === 'timeout';
}

export function classifyThrown(caught: unknown): PersonalSaveResult {
  if (caught instanceof TypeError) return 'offline';
  if (caught instanceof Error && isNetworkMessage(caught.message)) return 'offline';
  return 'failed';
}
