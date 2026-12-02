import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CLARITY_CONSENT_KEY,
  defaultConsent,
  parseConsent,
  type ClarityConsentState,
} from '@/lib/clarityConsent';

export async function loadClarityConsent(): Promise<ClarityConsentState> {
  try {
    const stored = await AsyncStorage.getItem(CLARITY_CONSENT_KEY);
    if (stored === null) return defaultConsent;
    const parsed: unknown = JSON.parse(stored);
    return parseConsent(parsed);
  } catch {
    return defaultConsent;
  }
}

export async function saveClarityConsent(state: ClarityConsentState): Promise<void> {
  try {
    await AsyncStorage.setItem(CLARITY_CONSENT_KEY, JSON.stringify(state));
  } catch {
    return;
  }
}
