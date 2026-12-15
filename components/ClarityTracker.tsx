import { useEffect, useRef, type ReactElement } from 'react';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { useClarityConsent } from '@/hooks/useClarityConsent';
import { useSession } from '@/hooks/useSession';
import {
  identifyClarity,
  pauseClarity,
  resetClarityUser,
  resumeClarity,
  setClarityScreen,
} from '@/lib/clarity';
import { clarityScreenName, isPausedScreen } from '@/lib/clarityScreens';

export function ClarityTracker(): ReactElement | null {
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ session?: string }>();
  const { consent } = useClarityConsent();
  const { user } = useSession();
  const granted = consent.status === 'granted';
  const userId = user?.id ?? null;
  const screen = clarityScreenName(pathname, { session: params.session });
  const identifiedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!granted) return;
    setClarityScreen(screen);
    if (isPausedScreen(screen)) {
      pauseClarity();
    } else {
      resumeClarity();
    }
  }, [granted, screen]);

  useEffect(() => {
    if (!granted) return;
    if (userId !== null) {
      identifyClarity(userId);
      identifiedRef.current = userId;
      return;
    }
    if (identifiedRef.current !== null) {
      resetClarityUser();
      identifiedRef.current = null;
    }
  }, [granted, userId]);

  return null;
}
