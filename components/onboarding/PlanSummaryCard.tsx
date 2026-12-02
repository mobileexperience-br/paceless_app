import { type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { CalendarDays, Dumbbell, Footprints, Repeat } from 'lucide-react-native';
import { Card, IconBadge, Text } from '@/components';
import type { PlanSummary } from '@/hooks/useGeneratePlan';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import {
  dayNames,
  dayPhrase,
  hasLockedWeeks,
  joinDayNames,
  shortDayName,
  weeksLabel,
  type PlanStructureFacts,
} from '@/lib/planStructureCopy';
import { createStyles, radius, sizes, spacing } from '@/theme';

interface PlanSummaryCardProps {
  summary: PlanSummary | null;
  facts: PlanStructureFacts;
}

interface PlanFactRowProps {
  icon: ReactElement;
  label: string;
  title: string;
  detail?: string;
  chips?: readonly number[];
}

function unlockedLabel(count: number): string {
  return count === 1 ? '1 primeira liberada' : `${String(count)} primeiras liberadas`;
}

function DayChips({ days }: { days: readonly number[] }): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.chips}>
      {days.map((day) => (
        <View key={day} style={styles.chip}>
          <Text variant="captionStrong" color={colors.primaryDeep} numberOfLines={1}>
            {shortDayName(day)}
          </Text>
        </View>
      ))}
    </View>
  );
}

function PlanFactRow({ icon, label, title, detail, chips }: PlanFactRowProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      <IconBadge tone="soft" size={spacing.huge}>
        {icon}
      </IconBadge>
      <View style={styles.rowText}>
        <Text variant="bodyStrong">{title}</Text>
        {chips ? <DayChips days={chips} /> : null}
        {detail ? (
          <Text variant="caption" color={colors.textSecondary}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function PlanSummaryCard({ summary, facts }: PlanSummaryCardProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const iconProps = { size: sizes.iconMd, color: colors.primaryDeep, strokeWidth: sizes.iconStroke };
  const runCount = facts.runDays.length;
  const runNames = facts.runDays.map((day) => dayNames[day] ?? '');
  const strengthPhrase = facts.strengthDay === null ? null : dayPhrase(facts.strengthDay);
  const totalTitle = summary ? `${weeksLabel(summary.fullWeeks)} de treino` : '';
  const totalDetail = summary
    ? hasLockedWeeks(summary)
      ? unlockedLabel(summary.weeks)
      : 'Todas liberadas'
    : '';

  return (
    <Card>
      <View style={styles.rows}>
        {summary ? (
          <PlanFactRow
            icon={<CalendarDays {...iconProps} />}
            label={`${totalTitle}: ${totalDetail}`}
            title={totalTitle}
            detail={totalDetail}
          />
        ) : null}
        {runCount > 0 ? (
          <PlanFactRow
            icon={<Footprints {...iconProps} />}
            label={`Corrida ${String(runCount)} vezes por semana: ${joinDayNames(runNames)}`}
            title={`Corrida ${String(runCount)}x por semana`}
            chips={facts.runDays}
          />
        ) : null}
        {strengthPhrase !== null ? (
          <PlanFactRow
            icon={<Dumbbell {...iconProps} />}
            label={`Fortalecimento ${strengthPhrase}. Curto, num dia sem corrida.`}
            title={`Fortalecimento ${strengthPhrase}`}
            detail="Curto, num dia sem corrida"
          />
        ) : null}
        {facts.walkRun ? (
          <PlanFactRow
            icon={<Repeat {...iconProps} />}
            label="Trote e caminhada. Alternados em cada corrida."
            title="Trote e caminhada"
            detail="Alternados em cada corrida"
          />
        ) : null}
      </View>
    </Card>
  );
}

const makeStyles = createStyles((palette) =>
  StyleSheet.create({
    rows: {
      gap: spacing.lg,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    rowText: {
      flex: 1,
      gap: spacing.xs,
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.full,
      backgroundColor: palette.primarySoft,
    },
  }),
);
