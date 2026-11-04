import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, Stack, useSegments } from 'expo-router';
import { Button, EmptyState, InlineError, Screen } from '@/components';
import { useHealthAutoSync } from '@/hooks/useHealthAutoSync';
import { useQueueFlush } from '@/hooks/useQueueFlush';
import { useProfile } from '@/hooks/useProfile';
import { usePushTokenSync } from '@/hooks/usePushTokenSync';
import { useReminderSync } from '@/hooks/useReminderSync';
import { useResumeWorkout } from '@/hooks/useResumeWorkout';
import { useSession } from '@/hooks/useSession';
import { useTheme } from '@/hooks/useTheme';
import { spacing } from '@/theme';

export default function AppLayout(): ReactElement | null {
  const { colors } = useTheme();
  const { session, loading, recovering, signOut } = useSession();
  const { profile, loading: profileLoading, failed: profileFailed, refreshing: profileRefreshing, refresh: refreshProfile } = useProfile();
  const segments = useSegments();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  useReminderSync();
  usePushTokenSync();
  useHealthAutoSync();
  useQueueFlush(session !== null);
  const onboardingDone = profile !== null && profile.onboarding_completed_at !== null;
  useResumeWorkout({
    ready: !loading && session !== null && !profileLoading && profile !== null,
    onboardingDone,
  });

  if (loading) {
    return null;
  }
  if (!session) {
    return <Redirect href="/welcome" />;
  }
  if (recovering) {
    return <Redirect href="/new-password" />;
  }
  if (profileLoading) {
    return null;
  }
  if (profile === null) {
    return (
      <Screen flush>
        <EmptyState
          title={profileFailed ? 'Não foi possível carregar sua conta.' : 'Não encontramos o seu perfil.'}
          description={
            profileFailed
              ? 'Verifique sua conexão e tente novamente.'
              : 'Tente novamente em instantes ou saia da conta.'
          }
          action={
            <View style={styles.actions}>
              <Button
                label={profileRefreshing ? 'Tentando novamente...' : 'Tentar novamente'}
                variant="secondary"
                disabled={profileRefreshing}
                onPress={() => {
                  void refreshProfile();
                }}
              />
              <Button
                label="Sair da conta"
                variant="text"
                onPress={() => {
                  setSignOutError(null);
                  void signOut().then((result) => {
                    setSignOutError(result.error);
                  });
                }}
              />
              <InlineError message={signOutError} />
            </View>
          }
        />
      </Screen>
    );
  }
  const inOnboarding = segments.includes('onboarding');
  if (profile.onboarding_completed_at === null && !inOnboarding) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      <Stack.Screen name="workout/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="workout/summary" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="plan-paywall" options={{ presentation: 'modal' }} />
      <Stack.Screen name="achievements" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.sm,
  },
});
