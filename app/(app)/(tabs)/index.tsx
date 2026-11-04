import { useCallback, type ReactElement } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { Button, Avatar, Screen, Text } from '@/components';
import { QuickAccess } from '@/components/home/QuickAccess';
import { LastWorkoutCard } from '@/components/home/LastWorkoutCard';
import { NoPlanCard } from '@/components/home/NoPlanCard';
import { PlanCard } from '@/components/home/PlanCard';
import { TodayCard } from '@/components/home/TodayCard';
import { WeekProgressCard } from '@/components/home/WeekProgressCard';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { useActivities } from '@/hooks/useActivities';
import { useDialog } from '@/hooks/useDialog';
import { takeDroppedNotice } from '@/lib/activityRejections';
import { usePlanWeekStatus } from '@/hooks/usePlanWeekStatus';
import { useProfile } from '@/hooks/useProfile';
import { ConnectionError } from '@/components/ConnectionError';
import { localToday } from '@/lib/planDates';
import { isEligibleLevel } from '@/lib/onboardingProgress';
import { currentWeekNumber, currentWeekRunCounts, planStartsOn, startableRunToday } from '@/lib/planProgress';
import { withRunCounts } from '@/lib/planWeekStatusParser';
import { createStyles, layout, opacity, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

export default function HomeScreen(): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const { name, avatarUrl, loading: profileLoading, profile } = useProfile();
  const firstName = name?.split(/\s+/)[0];
  const { activities, load, loading: activitiesLoading, failed: activitiesFailed } = useActivities();
  const retryHome = (): void => {
    void reloadPlan();
    void reloadWeek();
    void load();
  };
  const lastActivity = activities[0];
  const today = localToday();
  const { plan, loading: planLoading, error: planError, reload: reloadPlan } = useActivePlan();
  const { status, loading: weekLoading, error: weekError, reload: reloadWeek } = usePlanWeekStatus();
  const homeFailed = (planError !== null && plan === null) || weekError !== null || activitiesFailed;
  const noPlan = !planLoading && plan === null && planError === null;
  const level = profile?.level ?? null;
  const levelUnavailable = level !== null && !isEligibleLevel(level);
  const { starting, startWorkout } = useStartWorkout();
  const hasRunToday = startableRunToday(plan, today) !== null;
  const weekStatus = status && plan ? withRunCounts(status, currentWeekRunCounts(plan)) : null;
  const startsOn = plan ? planStartsOn(plan, today) : null;
  const attempt = status?.currentAttempt ?? 1;
  const weekNumber = plan ? currentWeekNumber(plan) : 1;
  const startLabel = hasRunToday || planLoading ? 'Iniciar treino' : 'Corrida livre';

  const { alert } = useDialog();

  useFocusEffect(
    useCallback((): void => {
      void load();
      void takeDroppedNotice().then((count) => {
        if (count > 0) {
          void alert({
            title: 'Atividade não salva',
            message: 'Uma atividade foi descartada porque o servidor não aceitou os dados. Os demais treinos seguem salvos.',
          });
        }
      });
    }, [alert, load]),
  );

  return (
    <Screen scroll flush edges={['top', 'left', 'right']}>
      <View style={styles.body}>
        <View style={[styles.topBar, { paddingTop: spacing.sm }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir perfil"
            hitSlop={sizes.hitSlop}
            onPress={() => { router.push('/profile'); }}
          >
            <Avatar uri={avatarUrl} size={sizes.badgeSm} />
          </Pressable>
          <View style={styles.spacer} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notificações"
            hitSlop={sizes.hitSlop}
            onPress={() => { router.push('/notifications'); }}
          >
            <Bell size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
          </Pressable>
        </View>

        <View style={styles.greeting}>
          <Text variant="title2" numberOfLines={2} ellipsizeMode="tail" style={profileLoading ? styles.hidden : undefined}>
            {firstName ? `Olá, ${firstName}!` : 'Olá!'}
          </Text>
          <Text variant="body" color={colors.textSecondary}>
            {noPlan && !levelUnavailable ? 'Vamos montar seu plano de treino?' : 'Pronto para o seu treino de hoje?'}
          </Text>
        </View>

        {homeFailed ? (
          <ConnectionError title="Sua página inicial" onRetry={retryHome} />
        ) : (
          <>
            {noPlan ? (
              <NoPlanCard levelUnavailable={levelUnavailable} />
            ) : (
              <PlanCard plan={plan} loading={planLoading} />
            )}

            <WeekProgressCard
              activities={activities}
              status={weekStatus}
              loading={activitiesLoading || weekLoading}
              startsOn={startsOn}
              attempt={attempt}
              weekNumber={weekNumber}
              failed={false}
              onRetry={retryHome}
            />

            <TodayCard
              plan={plan}
              loading={planLoading}
              today={today}
              startsOn={startsOn}
              attempt={attempt}
              failed={false}
              levelUnavailable={levelUnavailable}
              canAdvance={status?.canAdvance === true}
              onRetry={retryHome}
            />

            {lastActivity ? <LastWorkoutCard activity={lastActivity} /> : null}
          </>
        )}

        <Button
          label={starting ? 'Verificando conexão...' : startLabel}
          disabled={starting}
          icon={starting ? <ActivityIndicator size="small" color={colors.onPrimary} /> : undefined}
          onPress={() => {
            void startWorkout();
          }}
        />

        <QuickAccess />
      </View>
    </Screen>
  );
}

const makeStyles = createStyles(() =>
  StyleSheet.create({
    body: {
      paddingHorizontal: layout.screenPadding,
      gap: layout.cardGap,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    spacer: {
      flex: 1,
    },
    greeting: {
      gap: spacing.xs,
      marginTop: spacing.sm,
      marginBottom: spacing.xs,
    },
    hidden: {
      opacity: opacity.hidden,
    },
  }),
);
