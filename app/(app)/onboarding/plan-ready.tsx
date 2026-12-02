import { useEffect, useRef, type ReactElement } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertTriangle, CalendarCheck, ClipboardList, Hourglass, Settings2 } from 'lucide-react-native';
import { Button, IconBadge, InlineError, Screen, Text } from '@/components';
import { PlanSummaryCard } from '@/components/onboarding/PlanSummaryCard';
import { useCompleteOnboarding } from '@/hooks/useCompleteOnboarding';
import type { PlanSummary } from '@/hooks/useGeneratePlan';
import { useProfile } from '@/hooks/useProfile';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { paywallEnabled } from '@/lib/featureFlags';
import { answersFromProfile } from '@/lib/onboardingProgress';
import { flowStepTitle } from '@/lib/onboardingSteps';
import { hasLockedWeeks, planStructureFacts, weeksLabel } from '@/lib/planStructureCopy';
import { createStyles, layout, sizes, spacing } from '@/theme';

function planReadyCopy(summary: PlanSummary | null): string {
  if (summary === null) return 'Seu plano personalizado está pronto.';
  if (hasLockedWeeks(summary)) return `${weeksLabel(summary.fullWeeks)} para você começar a correr.`;
  return `${weeksLabel(summary.weeks)}, todas liberadas.`;
}

export default function PlanReadyScreen(): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const { status, error, summary, missingStep, run } = useCompleteOnboarding();
  const { profile } = useProfile();
  const started = useRef(false);
  const missingTitle = flowStepTitle(missingStep);
  const facts = planStructureFacts({
    trainingDays: answersFromProfile(profile).trainingDays ?? null,
    strength: profile?.strength ?? null,
    level: profile?.level ?? null,
  });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, [run]);

  const retry = (): void => {
    void run();
  };

  return (
    <Screen flush>
      <View style={styles.body}>
        {status === 'ready' ? (
          <>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.header}>
                <IconBadge tone="soft" size={sizes.badgeLg + spacing.sm}>
                  <CalendarCheck size={sizes.iconXl} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
                </IconBadge>
                <Text variant="title1" center>
                  Seu plano está pronto
                </Text>
                <Text variant="body" center color={colors.textSecondary}>
                  {planReadyCopy(summary)}
                </Text>
              </View>
              <PlanSummaryCard summary={summary} facts={facts} />
              <View style={styles.note}>
                <Settings2 size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
                <Text variant="caption" color={colors.textSecondary} style={styles.noteText}>
                  Dias e fortalecimento podem ser mudados em Configurações do plano.
                </Text>
              </View>
            </ScrollView>
            <View style={styles.footer}>
              <Button
                label="Continuar"
                onPress={() => {
                  router.replace(paywallEnabled ? '/plan-paywall' : '/(app)');
                }}
              />
            </View>
          </>
        ) : null}

        {status === 'unavailable' ? (
          <>
            <Hourglass size={sizes.iconHero} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
            <Text variant="title1" center>
              Seu plano ainda não está disponível
            </Text>
            <Text variant="body" center color={colors.textSecondary}>
              Por enquanto, o plano é para quem está começando. Você pode mudar seu nível em Configurações do
              plano.
            </Text>
            <Button
              label="Ir para o início"
              style={styles.cta}
              onPress={() => {
                router.replace('/(app)');
              }}
            />
          </>
        ) : null}

        {status === 'incomplete' ? (
          <>
            <ClipboardList size={sizes.iconHero} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
            <Text variant="title1" center>
              Falta uma etapa do seu plano
            </Text>
            <Text variant="body" center color={colors.textSecondary}>
              Responda &quot;{missingTitle}&quot; para montarmos seu plano.
            </Text>
            <Button
              label="Responder etapa"
              style={styles.cta}
              onPress={() => {
                router.replace('/onboarding');
              }}
            />
          </>
        ) : null}

        {status === 'failed' ? (
          <>
            <AlertTriangle size={sizes.iconHero} color={colors.danger} strokeWidth={sizes.iconStroke} />
            <Text variant="title1" center>
              Não foi possível montar seu plano
            </Text>
            <InlineError message={error} />
            <Button label="Tentar novamente" style={styles.cta} onPress={retry} />
          </>
        ) : null}

        {status === 'idle' || status === 'generating' ? (
          <>
            <ActivityIndicator size="large" color={colors.primaryDeep} accessibilityLabel="Montando seu plano" />
            <Text variant="title2" center>
              Montando seu plano...
            </Text>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const makeStyles = createStyles(() =>
  StyleSheet.create({
    body: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      paddingHorizontal: layout.screenPadding,
    },
    scroll: {
      flex: 1,
      alignSelf: 'stretch',
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      gap: layout.sectionGap,
    },
    header: {
      alignItems: 'center',
      gap: spacing.md,
    },
    note: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    noteText: {
      flex: 1,
    },
    footer: {
      alignSelf: 'stretch',
      paddingBottom: spacing.xxl,
      gap: spacing.sm,
    },
    cta: {
      alignSelf: 'stretch',
    },
  }),
);
