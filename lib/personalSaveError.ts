export type PersonalSaveResult = 'saved' | 'cpf_taken' | 'cpf_locked' | 'failed';

const UNIQUE_VIOLATION = '23505';

interface DatabaseError {
  code?: string;
  message?: string;
}

export function classifySaveError(error: DatabaseError): PersonalSaveResult {
  if (error.message?.includes('cpf_locked')) return 'cpf_locked';
  if (error.code === UNIQUE_VIOLATION) return 'cpf_taken';
  return 'failed';
}
