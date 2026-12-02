import { useCallback, useSyncExternalStore } from 'react';
import { setTraceConsent, subscribeTraceConsent, traceConsentSnapshot } from '@/lib/trace/traceStorage';

export function useTraceConsent(): { enabled: boolean; setEnabled: (enabled: boolean) => Promise<void> } {
  const enabled = useSyncExternalStore(subscribeTraceConsent, traceConsentSnapshot, traceConsentSnapshot);
  const setEnabled = useCallback((next: boolean) => setTraceConsent(next), []);
  return { enabled, setEnabled };
}
