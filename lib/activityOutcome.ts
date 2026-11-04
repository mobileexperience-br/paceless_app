export type InsertOutcome = 'sent' | 'sent_unlinked' | 'transient' | 'rejected' | 'quota';

export interface InsertError {
  code?: string;
  message?: string;
}

const PERMANENT_ERROR_PATTERN = /^(22|23)/;
const QUOTA_ERROR_CODE = 'P0001';
const QUOTA_ERROR_MESSAGE = 'activity_quota_exceeded';

export function isQuotaError(error: InsertError): boolean {
  return error.code === QUOTA_ERROR_CODE && error.message?.includes(QUOTA_ERROR_MESSAGE) === true;
}

export function outcomeOf(error: InsertError): InsertOutcome {
  if (isQuotaError(error)) return 'quota';
  return error.code !== undefined && PERMANENT_ERROR_PATTERN.test(error.code) ? 'rejected' : 'transient';
}
