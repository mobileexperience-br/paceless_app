import { useCallback, useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, CheckCircle, EmptyState, Screen, ScreenHeader, Text } from '@/components';
import { StepList } from '@/components/plan/StepList';
import { SendWorkoutButton } from '@/components/watches/SendWorkoutButton';
import { NoPlanState, PlanError, PlanLoading } from '@/components/plan/PlanStates';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { loadResumableSession } from '@/lib/activeSession';
import { formatLongDate } from '@/lib/planCalendar';
import { localToday } from '@/lib/planDates';
import {
  canStartSession,
  distanceTargetLabel,
  findSession,
  intensityLabel,
  sessionTargetLabel,
  stateOn,
  zoneLabel,
} from '@/lib/planProgress';
import { createStyles, layout, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ActivePlan, PlanSession } from '@/types/training';

export default function PlanSessionScreen(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { plan, loading, error, reload } = useActivePlan();
  const [resumable, setResumable] = useState<boolean>(false);

  useFocusEffect(
    useCallback((): void => {
      void loadResumableSession().then((saved) => {
        setResumable(saved !== null);
      });
    }, []),
  );

  if (plan === null) {
    if (loading) return <Centered><PlanLoading /></Centered>;
    if (error) return <Centered><PlanError message={error} onRetry={() => { void reload(); }} /></Centered>;
    return <Centered><NoPlanState /></Centered>;
  }

  const session = id ? findSession(plan, id) : null;
  if (session === null) return <Centered><SessionNotFound /></Centered>;

  return <SessionContent plan={plan} session={session} resumable={resumable} />;
}

function Centered({ children }: { children: ReactElement }): ReactElement {
  return (
    <Screen flush>
      <ScreenHeader showBack fallbackHref="/plan" title="Treino" />
      {children}
    </Screen>
  );
}

function SessionNotFound(): ReactElement {
  const router = useRouter();
  return (
    <EmptyState
      title="Treino não encontrado"
      action={
        <Button
          label="Voltar ao plano"
          onPress={() => {
            router.replace('/plan');
          }}
        />
      }
    />
  );
}

interface SessionContentProps {
  plan: ActivePlan;
  session: PlanSession;
  resumable: boolean;
}

function SessionContent({ plan, session, resumable }: SessionContentProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { startWorkout } = useStartWorkout();
  const insets = useSafeAreaInsets();
  const today = localToday();
  const { workout } = session;
  const state = stateOn(session, today);
  const isRun = workout.kind === 'run';
  const isCompleted = state === 'completed';
  const startable = canStartSession(plan, session, today);
  const upcoming = session.weekNumber > plan.currentWeek;
  const meta = [
    formatLongDate(session.date),
    intensityLabel(workout.intensity),
    zoneLabel(workout.zone),
    sessionTargetLabel(workout),
  ].filter((part): part is string => part !== null);
  const completedOn = session.completedAt
    ? formatLongDate(localToday(new Date(session.completedAt)))
    : formatLongDate(session.date);
  const startPlanSession = (): void => {
    void startWorkout(session.id, { directResume: resumable });
  };

  return (
    <Screen flush edges={['top', 'left', 'right']}>
      <ScreenHeader showBack fallbackHref="/plan" title={workout.title} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text variant="caption" color={colors.textSecondary}>
          {meta.join(' • ')}
        </Text>
        {workout.description ? (
          <Text variant="body" color={colors.textSecondary}>
            {workout.description}
          </Text>
        ) : null}
        <Text variant="title3" style={styles.sectionTitle}>
          Passos
        </Text>
        <StepList steps={workout.steps} distanceLabel={distanceTargetLabel(workout)} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        {isCompleted ? (
          <View style={styles.doneRow}>
            <CheckCircle checked size={sizes.iconLg} decorative />
            <Text variant="captionStrong" color={colors.primaryDeep} style={styles.grow}>
              {`Concluído em ${completedOn}`}
            </Text>
          </View>
        ) : null}
        {isCompleted && isRun ? (
          <Button
            label="Fazer uma corrida livre"
            variant="secondary"
            onPress={() => {
              void startWorkout(undefined, { freeRun: true });
            }}
          />
        ) : null}
        {!isCompleted && isRun && startable ? (
          <Button label="Iniciar treino" onPress={startPlanSession} />
        ) : null}
        {!isCompleted && isRun && session.date >= today ? <SendWorkoutButton sessionId={session.id} /> : null}
        {!isCompleted && isRun && !startable && upcoming ? (
          <Text variant="caption" color={colors.textSecondary} center>
            Libera quando você avançar de semana.
          </Text>
        ) : null}
        {!isCompleted && isRun && !startable && !upcoming ? (
          <Text variant="caption" color={colors.textSecondary} center>
            {state === 'pending'
              ? `Libera em ${formatLongDate(session.date).toLowerCase()}`
              : 'Esta sessão não está mais disponível.'}
          </Text>
        ) : null}
        {!isCompleted && !isRun ? (
          <Text variant="caption" color={colors.textSecondary} center>
            Fortalecimento ainda não tem treino guiado. Em breve você poderá marcá-lo como concluído.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const makeStyles = createStyles(() =>
  StyleSheet.create({
    scroll: {
      flex: 1,
    },
    body: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: layout.screenBottom,
      gap: spacing.md,
    },
    sectionTitle: {
      marginTop: spacing.sm,
    },
    footer: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.md,
      paddingBottom: spacing.lg,
      gap: spacing.sm,
    },
    doneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    grow: {
      flexGrow: 1,
      flexShrink: 1,
    },
  }),
);
