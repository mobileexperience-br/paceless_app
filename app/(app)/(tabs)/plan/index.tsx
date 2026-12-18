import { useMemo, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { Card, ListRow, Screen, ScreenTitle, Text } from '@/components';
import { NextSessionCard } from '@/components/plan/NextSessionCard';
import { NoPlanState, PlanError, PlanLoading } from '@/components/plan/PlanStates';
import { PlanHero } from '@/components/plan/PlanHero';
import { WeekList } from '@/components/plan/WeekList';
import { WeekStatusCard } from '@/components/plan/WeekStatusCard';
import { AdaptationCards } from '@/components/plan/AdaptationCards';
import { useAdaptation } from '@/hooks/useAdaptation';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useProfile } from '@/hooks/useProfile';
import { usePlanWeekStatus } from '@/hooks/usePlanWeekStatus';
import { localToday } from '@/lib/planDates';
import {
  currentWeekNumber,
  currentWeekRunCounts,
  findWeek,
  hasNextWeek,
  isPlanLocked,
  nextSession,
  planStartsOn,
} from '@/lib/planProgress';
import { withRunCounts } from '@/lib/planWeekStatusParser';
import { hasMissedRunSessions } from '@/lib/todayView';
import { isEligibleLevel } from '@/lib/onboardingProgress';
import { useDialog } from '@/hooks/useDialog';
import { createStyles, layout, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

export default function PlanScreen(): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const { plan, loading, error, reload } = useActivePlan();
  const week = usePlanWeekStatus();
  const adaptation = useAdaptation();
  const { confirm } = useDialog();
  const { profile } = useProfile();
  const today = localToday();
  const level = profile?.level ?? null;
  const levelUnavailable = level !== null && !isEligibleLevel(level);

  const weekStatus = useMemo(
    () => (week.status !== null && plan !== null ? withRunCounts(week.status, currentWeekRunCounts(plan)) : null),
    [week.status, plan],
  );
  const next = useMemo(() => (plan !== null ? nextSession(plan, today) : null), [plan, today]);

  const afterWeekAction = (action: () => Promise<void>): void => {
    void action().then(() => reload());
  };

  const confirmRepeat = async (weekNumber: number): Promise<void> => {
    const repeat = await confirm({
      title: `Repetir a semana ${String(weekNumber)}?`,
      message: 'Você vai refazer esta semana do começo. O histórico de treinos continua salvo.',
      confirmLabel: 'Repetir semana',
      cancelLabel: 'Cancelar',
    });
    if (repeat) afterWeekAction(week.repeat);
  };

  if (plan === null) {
    return (
      <Screen scroll flush>
        <ScreenTitle title="Plano" />
        <View style={styles.body}>
          {loading ? <PlanLoading /> : null}
          {!loading && error ? <PlanError message={error} onRetry={() => { void reload(); }} /> : null}
          {!loading && !error ? <NoPlanState levelUnavailable={levelUnavailable} /> : null}
        </View>
      </Screen>
    );
  }

  const weekNumber = currentWeekNumber(plan);
  const currentWeek = findWeek(plan, weekNumber);
  const isToday = next?.date === today;
  const delayed = hasMissedRunSessions(plan, today);
  const startsOn = planStartsOn(plan, today);

  return (
    <Screen scroll flush edges={['top', 'left', 'right']}>
      <ScreenTitle title="Plano" />
      <View style={styles.body}>
        <PlanHero
          name={plan.name}
          weekNumber={weekNumber}
          fullWeeks={plan.fullWeeks}
          weekTitle={currentWeek?.title ?? ''}
          done={currentWeek?.done ?? 0}
          total={currentWeek?.total ?? 0}
          startsOn={startsOn}
          attempt={week.status?.currentAttempt ?? 1}
        />

        <AdaptationCards adaptation={adaptation} onChanged={() => { void reload(); void week.reload(); }} />

        {weekStatus !== null && startsOn === null ? (
          <WeekStatusCard
            status={weekStatus}
            busy={week.busy}
            error={week.error}
            onAdvance={() => {
              afterWeekAction(week.advance);
            }}
            onRepeat={() => {
              void confirmRepeat(weekNumber);
            }}
            onUnlock={() => {
              router.push('/plan-paywall');
            }}
          />
        ) : null}

        <NextSessionCard
          session={next}
          isToday={isToday}
          locked={isPlanLocked(plan) && !hasNextWeek(plan)}
          advance={hasNextWeek(plan)}
          canAdvance={week.status?.canAdvance === true}
          delayed={delayed}
        />

        <Text variant="title3" style={styles.sectionTitle}>
          Semanas
        </Text>
        <WeekList plan={plan} />

        <Card flush>
          <ListRow
            title="Configurações do plano"
            leading={<Settings size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />}
            showChevron
            onPress={() => {
              router.push('/plan/settings');
            }}
          />
        </Card>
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
    sectionTitle: {
      marginTop: spacing.sm,
    },
  }),
);
