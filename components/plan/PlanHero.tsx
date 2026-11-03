import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, ProgressBar, Text } from '@/components';
import { formatLongDate } from '@/lib/planCalendar';
import { createStyles, layout, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

interface PlanHeroProps {
  name: string;
  weekNumber: number;
  fullWeeks: number;
  weekTitle: string;
  done: number;
  total: number;
  startsOn: string | null;
  attempt: number;
}

export function PlanHero({
  name,
  weekNumber,
  fullWeeks,
  weekTitle,
  done,
  total,
  startsOn,
  attempt,
}: PlanHeroProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const progress = total === 0 ? 0 : done / total;
  const showWeekTitle = weekTitle !== '' && weekTitle !== `Semana ${String(weekNumber)}`;

  return (
    <Card flush>
      <View style={styles.hero}>
        <View style={styles.heroText}>
          <Text variant="title3" color={colors.onPrimary} numberOfLines={2}>
            {name}
          </Text>
          <Text variant="caption" color={colors.onPrimary}>
            {`Semana ${String(weekNumber)} de ${String(fullWeeks)}`}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        {showWeekTitle ? (
          <Text variant="bodyStrong" numberOfLines={2}>
            {weekTitle}
          </Text>
        ) : null}
        <ProgressBar
          progress={progress}
          accessibilityValue={{ min: 0, max: total, now: done }}
        />
        <Text variant="caption" color={colors.textSecondary}>
          {startsOn !== null
            ? `${attempt > 1 ? `Repetição da semana ${String(weekNumber)}` : 'Seu plano'} começa em ${formatLongDate(startsOn).toLowerCase()}`
            : `${String(done)} de ${String(total)} treinos nesta semana`}
        </Text>
      </View>
    </Card>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    hero: {
      backgroundColor: colors.primary,
      padding: layout.cardPadding,
      gap: spacing.lg,
    },
    heroText: {
      gap: spacing.xs,
    },
    footer: {
      padding: layout.cardPadding,
      gap: spacing.md,
    },
  }),
);
