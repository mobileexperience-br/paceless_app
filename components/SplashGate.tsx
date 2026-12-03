import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { usePreferences } from '@/hooks/usePreferences';
import { useSession } from '@/hooks/useSession';

export function SplashGate(): null {
  const { loading } = useSession();
  const { hydrated } = usePreferences();
  const ready = !loading && hydrated;

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  return null;
}
