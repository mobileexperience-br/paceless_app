export type PersonalSaveResult = 'saved' | 'cpf_rejected' | 'cpf_locked' | 'offline' | 'failed';

const UNIQUE_VIOLATION = '23505';
const NETWORK_MARKERS = ['network', 'fetch', 'timeout'];

interface DatabaseError {
  code?: string;
  message?: string;
}

function isNetworkMessage(message: string | undefined): boolean {
  const text = message?.toLowerCase() ?? '';
  return NETWORK_MARKERS.some((marker) => text.includes(marker));
}

export function classifySaveError(error: DatabaseError): PersonalSaveResult {
  if (error.message?.includes('cpf_locked')) return 'cpf_locked';
  if (error.message?.includes('cpf_rejected')) return 'cpf_rejected';
  if (error.code === UNIQUE_VIOLATION) return 'cpf_rejected';
  if (!error.code && isNetworkMessage(error.message)) return 'offline';
  return 'failed';
}

export function classifyThrown(caught: unknown): PersonalSaveResult {
  if (caught instanceof TypeError) return 'offline';
  if (caught instanceof Error && isNetworkMessage(caught.message)) return 'offline';
  return 'failed';
}
