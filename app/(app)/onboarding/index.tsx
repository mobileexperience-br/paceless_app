import { useEffect, useState, type ReactElement } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Button, InlineError, ProgressBar, Screen, ScreenHeader, Text } from '@/components';
import { PersonalStep } from '@/components/onboarding/PersonalStep';
import { SelectableCard } from '@/components/paywall/SelectableCard';
import { useOnboarding } from '@/hooks/useOnboarding';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { onboardingSteps, optionsForStep, stepSubtitle } from '@/lib/onboardingSteps';
import { createStyles, layout, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

export default function OnboardingScreen(): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const { profile, loading: profileLoading } = useProfile();
  const { signOut } = useSession();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [personalSaving, setPersonalSaving] = useState<boolean>(false);
  const {
    loading,
    stepIndex,
    stepCount,
    stepKey,
    answers,
    personalEdits,
    setPersonalEdits,
    selected,
    isFirst,
    isLast,
    saving,
    error,
    answer,
    next,
    back,
  } = useOnboarding();

  const busy = saving || personalSaving;

  const onHeaderBack = (): void => {
    if (!busy) back();
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', (): boolean => {
      if (stepIndex === 0) return false;
      if (!busy) back();
      return true;
    });
    return (): void => {
      subscription.remove();
    };
  }, [stepIndex, busy, back]);

  if (!profileLoading && profile?.onboarding_completed_at) {
    return <Redirect href="/(app)" />;
  }
  if (loading) return <Screen flush>{null}</Screen>;

  const current = onboardingSteps[stepIndex] ?? onboardingSteps[0];

  const onContinue = async (): Promise<void> => {
    await next();
  };

  const onSignOut = (): void => {
    setSignOutError(null);
    void signOut().then((result) => {
      if (result.error) {
        setSignOutError(result.error);
        return;
      }
      router.replace('/(pre-auth)/welcome');
    });
  };

  return (
    <Screen flush>
      <ScreenHeader
        showBack={!isFirst}
        onBack={onHeaderBack}
        centerLabel={isLast ? 'Última etapa' : `${String(stepIndex + 1)} de ${String(stepCount)}`}
      />
      <View style={styles.progressArea}>
        <ProgressBar progress={(stepIndex + 1) / stepCount} style={styles.progress} />
      </View>

      {stepKey === 'personal' ? (
        <PersonalStep
          edits={personalEdits}
          onEditsChange={setPersonalEdits}
          onSavingChange={setPersonalSaving}
          onDone={() => {
            router.replace('/onboarding/plan-ready');
          }}
        />
      ) : (
        <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.intro}>
          <Text variant="title1">{current?.title}</Text>
          <Text variant="body" color={colors.textSecondary}>
            {current ? stepSubtitle(current, answers) : null}
          </Text>
        </View>

        <View accessibilityRole="radiogroup" style={styles.options}>
          {(current ? optionsForStep(current, answers) : []).map((option) => (
            <SelectableCard
              key={option.id}
              active={selected === option.id}
              onPress={() => {
                answer(option.id);
              }}
            >
              <Text variant="bodyStrong">{option.label}</Text>
              {option.description ? (
                <Text variant="caption" color={colors.textSecondary}>
                  {option.description}
                </Text>
              ) : null}
            </SelectableCard>
          ))}
        </View>
        <InlineError message={error ?? signOutError} />
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={saving ? 'Salvando...' : 'Continuar'}
          disabled={!selected || saving}
          onPress={() => {
            void onContinue();
          }}
        />
        <Button variant="text" label="Sair da conta" disabled={saving} onPress={onSignOut} />
      </View>
        </>
      )}
    </Screen>
  );
}

const makeStyles = createStyles((palette) =>
  StyleSheet.create({
    progressArea: {
      paddingBottom: spacing.md,
      backgroundColor: palette.background,
    },
    progress: {
      marginHorizontal: layout.screenPadding,
    },
    scroll: {
      flex: 1,
    },
    body: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.xxl,
      gap: spacing.xxl,
    },
    intro: {
      gap: spacing.sm,
    },
    options: {
      gap: layout.cardGap,
    },
    footer: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
    },
  }),
);
