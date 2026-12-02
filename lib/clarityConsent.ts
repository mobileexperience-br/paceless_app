export type ClarityConsentStatus = 'unknown' | 'granted' | 'declined';

export interface ClarityConsentState {
  status: ClarityConsentStatus;
  decidedAt: number | null;
  promptCount: number;
}

export const CLARITY_CONSENT_KEY = 'paceless:clarity-consent';
export const REPROMPT_DELAY_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_PROMPTS = 3;

export const defaultConsent: ClarityConsentState = {
  status: 'unknown',
  decidedAt: null,
  promptCount: 0,
};

const statuses: readonly ClarityConsentStatus[] = ['unknown', 'granted', 'declined'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStatus(value: unknown): value is ClarityConsentStatus {
  return statuses.some((status) => status === value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function parseConsent(raw: unknown): ClarityConsentState {
  if (!isRecord(raw) || !isStatus(raw['status']) || !isCount(raw['promptCount'])) {
    return defaultConsent;
  }
  const decidedAt = typeof raw['decidedAt'] === 'number' ? raw['decidedAt'] : null;
  return { status: raw['status'], decidedAt, promptCount: raw['promptCount'] };
}

export function shouldPrompt(state: ClarityConsentState, now: number): boolean {
  if (state.status === 'granted') return false;
  if (state.status === 'unknown') return true;
  if (state.decidedAt === null) return false;
  return state.promptCount < MAX_PROMPTS && now - state.decidedAt >= REPROMPT_DELAY_MS;
}

export function decide(state: ClarityConsentState, accepted: boolean, now: number): ClarityConsentState {
  return {
    status: accepted ? 'granted' : 'declined',
    decidedAt: now,
    promptCount: state.promptCount + 1,
  };
}

export function setFromSettings(state: ClarityConsentState, enabled: boolean, now: number): ClarityConsentState {
  if (enabled) {
    return { status: 'granted', decidedAt: now, promptCount: state.promptCount };
  }
  return { status: 'declined', decidedAt: now, promptCount: MAX_PROMPTS };
}
