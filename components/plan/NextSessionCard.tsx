import { memo, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarCheck, Dumbbell, Footprints } from 'lucide-react-native';
import { Card, IconBadge, Text } from '@/components';
import { relativeDayLabel } from '@/lib/planCalendar';
import { localToday } from '@/lib/planDates';
import { sessionTargetLabel } from '@/lib/planProgress';
import { createStyles, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { PlanSession } from '@/types/training';

interface NextSessionCardProps {
  session: PlanSession | null;
  isToday: boolean;
  locked: boolean;
  advance: boolean;
  canAdvance: boolean;
  delayed: boolean;
}

interface EmptyCopy {
  title: string;
  detail: string;
  paywall: boolean;
}

function delayedDetailOf(canAdvance: boolean): string {
  return canAdvance ? 'Repita a semana ou avance para a próxima.' : 'Repita a semana para continuar.';
}

function emptyCopyOf(delayed: boolean, canAdvance: boolean, advance: boolean, locked: boolean): EmptyCopy {
  if (delayed) {
    return { title: 'Semana encerrada', detail: delayedDetailOf(canAdvance), paywall: false };
  }
  if (advance) {
    return { title: 'Semana concluída, avance', detail: 'Avance para a próxima semana do plano.', paywall: false };
  }
  if (locked) {
    return { title: 'Continue no Premium', detail: 'Assine para liberar as próximas semanas do plano.', paywall: true };
  }
  return { title: 'Plano concluído', detail: 'Gere um novo plano nas configurações.', paywall: false };
}

function NextSessionCardView({ session, isToday, locked, advance, canAdvance, delayed }: NextSessionCardProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const heading = isToday ? 'Treino de hoje' : 'Próximo treino';
  const today = localToday();
  const dateText = session === null || session.date < today ? null : relativeDayLabel(session.date, today);

  if (!session) {
    const copy = emptyCopyOf(delayed, canAdvance, advance, locked);
    return (
      <Pressable
        accessibilityRole={copy.paywall ? 'button' : undefined}
        disabled={!copy.paywall}
        onPress={() => {
          router.push('/plan-paywall');
        }}
      >
        <Card>
          <Text variant="captionStrong">Próximo treino</Text>
          <View style={styles.row}>
            <IconBadge tone="primary" size={sizes.badgeLg}>
              <CalendarCheck size={sizes.iconLg} color={colors.onPrimary} strokeWidth={sizes.iconStroke} />
            </IconBadge>
            <View style={styles.texts}>
              <Text variant="bodyStrong">{copy.title}</Text>
              <Text variant="caption" color={colors.textSecondary}>
                {copy.detail}
              </Text>
            </View>
          </View>
        </Card>
      </Pressable>
    );
  }

  const Icon = session.workout.kind === 'strength' ? Dumbbell : Footprints;
  const target = sessionTargetLabel(session.workout);
  const details = [dateText, target].filter((part) => part !== null).join(' • ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${heading}: ${session.workout.title}${dateText === null ? '' : `, ${dateText}`}`}
      onPress={() => {
        router.push(`/plan/session/${session.id}`);
      }}
      style={({ pressed }) => (pressed ? styles.pressed : null)}
    >
      <Card>
        <Text variant="captionStrong">{heading}</Text>
        <View style={styles.row}>
          <IconBadge tone="primary" size={sizes.badgeLg}>
            <Icon size={sizes.iconLg} color={colors.onPrimary} strokeWidth={sizes.iconStroke} />
          </IconBadge>
          <View style={styles.texts}>
            <Text variant="bodyStrong" numberOfLines={2}>
              {session.workout.title}
            </Text>
            <Text variant="caption" color={colors.textSecondary} numberOfLines={2}>
              {details}
            </Text>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const makeStyles = createStyles(() =>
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
      opacity: 0.85,
    },
  }),
);

export const NextSessionCard = memo(NextSessionCardView);
