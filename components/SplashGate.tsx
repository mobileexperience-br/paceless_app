import { useEffect } from 'react';
import { useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { usePreferences } from '@/hooks/usePreferences';
import { useSession } from '@/hooks/useSession';

export function SplashGate(): null {
  const { loading } = useSession();
  const { hydrated } = usePreferences();
  const segments: string[] = useSegments();
  const routed = segments.length > 0;
  const ready = !loading && hydrated && routed;

  useEffect(() => {
    if (!ready) return;
    const frame = requestAnimationFrame(() => {
      void SplashScreen.hideAsync();
    });
    return (): void => {
      cancelAnimationFrame(frame);
    };
  }, [ready]);

  return null;
}
