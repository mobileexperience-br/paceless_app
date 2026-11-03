import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarCheck, CloudOff, Dumbbell, Footprints, Moon, type LucideIcon } from 'lucide-react-native';
import { Card, IconBadge, Text } from '@/components';
import {
  hasNextWeek,
  isPlanLocked,
  isRunSession,
  nextSession,
  sessionTargetLabel,
  stateOn,
  todaySessions,
} from '@/lib/planProgress';
import { formatDayCaption, formatLongDate, weekdayName } from '@/lib/planCalendar';
import { createStyles, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ActivePlan, PlanSession } from '@/types/training';

interface TodayCardProps {
  plan: ActivePlan | null;
  loading: boolean;
  today: string;
  startsOn: string | null;
  failed: boolean;
  onRetry: () => void;
}

const loadingView: TodayView = {
  title: 'Carregando seu treino',
  detail: 'Aguarde um instante.',
  route: '/plan',
  icon: CalendarCheck,
};

function startsOnView(startsOn: string): TodayView {
  return {
    title: `Seu plano começa em ${formatLongDate(startsOn).toLowerCase()}`,
    detail: 'Toque para ver as semanas do plano.',
    route: '/plan',
    icon: CalendarCheck,
  };
}

const failedView: TodayView = {
  title: 'Plano indisponível',
  detail: 'Verifique sua conexão e toque para tentar de novo.',
  route: '/plan',
  icon: CloudOff,
};

const lockedView: TodayView = {
  title: 'Continue no Premium',
  detail: 'Assine para liberar as próximas semanas do plano.',
  route: '/plan-paywall',
  icon: CalendarCheck,
};

const advanceView: TodayView = {
  title: 'Semana concluída, avance',
  detail: 'Avance para a próxima semana do plano.',
  route: '/plan',
  icon: CalendarCheck,
};

interface TodayView {
  title: string;
  detail: string;
  route: string;
  icon: LucideIcon;
}

function sessionDetail(session: PlanSession): string {
  const target = sessionTargetLabel(session.workout);
  return target ? `${session.workout.title} • ${target}` : session.workout.title;
}

function sessionIcon(session: PlanSession): LucideIcon {
  return session.workout.kind === 'strength' ? Dumbbell : Footprints;
}

function todayViewOf(plan: ActivePlan | null, today: string, startsOn: string | null): TodayView {
  if (plan === null) {
    return {
      title: 'Nenhum treino agendado',
      detail: 'Configure seu plano para começar.',
      route: '/plan/settings',
      icon: Moon,
    };
  }
  if (startsOn !== null) return startsOnView(startsOn);
  const todayRuns = todaySessions(plan, today).filter(
    (session) => isRunSession(session) && session.weekNumber === plan.currentWeek,
  );
  const pending = todayRuns.find((session) => stateOn(session, today) !== 'completed');
  if (pending) {
    return {
      title: 'Treino de hoje',
      detail: sessionDetail(pending),
      route: `/plan/session/${pending.id}`,
      icon: sessionIcon(pending),
    };
  }
  const finished = todayRuns.at(0);
  if (finished) {
    const strength = todaySessions(plan, today).find(
      (session) => !isRunSession(session) && session.weekNumber === plan.currentWeek && stateOn(session, today) === 'today',
    );
    return {
      title: 'Treino de hoje concluído',
      detail: strength ? `Musculação hoje: ${strength.workout.title}` : sessionDetail(finished),
      route: `/plan/session/${finished.id}`,
      icon: CalendarCheck,
    };
  }
  const next = nextSession(plan, today);
  if (next) {
    const restingToday = todaySessions(plan, today).length === 0;
    return {
      title: restingToday ? 'Hoje é dia de descanso' : 'Sem corrida hoje',
      detail: `Próximo: ${next.workout.title}, ${weekdayName(next.date)} ${formatDayCaption(next.date)}`,
      route: `/plan/session/${next.id}`,
      icon: Moon,
    };
  }
  if (hasNextWeek(plan)) return advanceView;
  if (isPlanLocked(plan)) return lockedView;
  return {
    title: 'Plano concluído',
    detail: 'Gere um novo plano nas configurações.',
    route: '/plan/settings',
    icon: CalendarCheck,
  };
}

export function TodayCard({ plan, loading, today, startsOn, failed, onRetry }: TodayCardProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const showFailed = failed && plan === null;
  const showLoading = loading && plan === null && !showFailed;
  const view = showFailed ? failedView : showLoading ? loadingView : todayViewOf(plan, today, startsOn);
  const Icon = view.icon;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${view.title}. ${view.detail}`}
      accessibilityState={{ busy: showLoading }}
      onPress={() => {
        if (showFailed) onRetry();
        else router.push(view.route);
      }}
    >
      {({ pressed }) => (
        <Card style={pressed ? styles.pressed : undefined}>
          <Text variant="captionStrong">Próximo treino</Text>
          <View style={styles.row}>
            <IconBadge tone="primary" size={sizes.badgeLg}>
              <Icon size={sizes.iconLg} color={colors.onPrimary} strokeWidth={sizes.iconStroke} />
            </IconBadge>
            <View style={styles.texts}>
              <Text variant="bodyStrong" numberOfLines={2}>
                {view.title}
              </Text>
              <Text variant="caption" color={colors.textSecondary} numberOfLines={2}>
                {view.detail}
              </Text>
            </View>
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.md,
    },
    texts: {
      flexGrow: 1,
      flexShrink: 1,
      gap: spacing.xs,
    },
    pressed: {
      backgroundColor: colors.track,
    },
  }),
);
