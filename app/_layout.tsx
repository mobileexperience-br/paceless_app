import type { ReactElement } from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { PurchasesSync } from '@/components/PurchasesSync';
import { ClarityConsentPrompt } from '@/components/ClarityConsentPrompt';
import { ClarityTracker } from '@/components/ClarityTracker';
import { ClarityProvider } from '@/providers/ClarityProvider';
import { TraceTracker } from '@/components/TraceTracker';
import { DialogProvider } from '@/providers/DialogProvider';
import '@/lib/trackingTask';
import { PreferencesProvider } from '@/providers/PreferencesProvider';
import { SessionProvider } from '@/providers/SessionProvider';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { ThemedStack } from '@/components/ThemedStack';
import { SplashGate } from '@/components/SplashGate';
import { configureReminders } from '@/lib/platform/reminders';

void SplashScreen.preventAutoHideAsync();
configureReminders();

export default function RootLayout(): ReactElement | null {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <PreferencesProvider>
          <ThemeProvider>
            <DialogProvider>
              <ClarityProvider>
                <SplashGate />
                <PurchasesSync />
                <ClarityTracker />
                <TraceTracker />
                <ClarityConsentPrompt />
                <ThemedStack>
                  <Stack.Screen name="(pre-auth)" />
                  <Stack.Screen name="(app)" />
                  <Stack.Screen name="legal/terms" />
                  <Stack.Screen name="legal/privacy" />
                  <Stack.Screen name="legal/corra-conduct" />
                  <Stack.Screen name="auth/callback" />
                </ThemedStack>
              </ClarityProvider>
            </DialogProvider>
          </ThemeProvider>
        </PreferencesProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
