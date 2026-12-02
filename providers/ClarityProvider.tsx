import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  decide,
  defaultConsent,
  setFromSettings,
  type ClarityConsentState,
} from '@/lib/clarityConsent';
import { loadClarityConsent, saveClarityConsent } from '@/lib/clarityConsentStorage';
import { resumeClarity, startClarity, stopClarity } from '@/lib/clarity';

export interface ClarityValue {
  consent: ClarityConsentState;
  loaded: boolean;
  accept: () => Promise<void>;
  decline: () => Promise<void>;
  setEnabled: (enabled: boolean) => Promise<void>;
}

export const ClarityContext = createContext<ClarityValue | null>(null);

export function ClarityProvider({ children }: { children: ReactNode }): ReactElement {
  const [consent, setConsent] = useState<ClarityConsentState>(defaultConsent);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void loadClarityConsent().then((stored) => {
      if (!active) return;
      setConsent(stored);
      setLoaded(true);
      if (stored.status === 'granted') startClarity();
    });
    return (): void => {
      active = false;
    };
  }, []);

  const persist = useCallback(async (next: ClarityConsentState): Promise<void> => {
    setConsent(next);
    await saveClarityConsent(next);
  }, []);

  const accept = useCallback(async (): Promise<void> => {
    await persist(decide(consent, true, Date.now()));
    startClarity();
    resumeClarity();
  }, [consent, persist]);

  const decline = useCallback(async (): Promise<void> => {
    await persist(decide(consent, false, Date.now()));
    stopClarity();
  }, [consent, persist]);

  const setEnabled = useCallback(
    async (enabled: boolean): Promise<void> => {
      await persist(setFromSettings(consent, enabled, Date.now()));
      if (enabled) {
        startClarity();
        resumeClarity();
      } else {
        stopClarity();
      }
    },
    [consent, persist],
  );

  const value = useMemo<ClarityValue>(
    () => ({ consent, loaded, accept, decline, setEnabled }),
    [consent, loaded, accept, decline, setEnabled],
  );

  return <ClarityContext.Provider value={value}>{children}</ClarityContext.Provider>;
}
