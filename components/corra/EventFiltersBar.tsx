import { useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { FilterChip } from '@/components/corra/FilterChip';
import { isoDate, periodLabels } from '@/lib/corraFormat';
import { corraPhases, phaseLabels } from '@/lib/corraPhase';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { CorraPhase, DayPeriod } from '@/types/corra';

interface EventFiltersBarProps {
  phase: CorraPhase | null;
  period: DayPeriod | null;
  date: string | null;
  accessibleOnly: boolean;
  premium: boolean;
  onPhase: (phase: CorraPhase | null) => void;
  onPeriod: (period: DayPeriod | null) => void;
  onDate: (date: string | null) => void;
  onAccessible: (value: boolean) => void;
}

const periods: readonly DayPeriod[] = ['morning', 'afternoon', 'evening'];
const dayMs = 86_400_000;

export function EventFiltersBar(props: EventFiltersBarProps): ReactElement {
  const { colors } = useTheme();
  const [{ today, tomorrow }] = useState(() => {
    const now = new Date();
    return { today: isoDate(now), tomorrow: isoDate(new Date(now.getTime() + dayMs)) };
  });
  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {corraPhases.map((phase) => (
          <FilterChip
            key={phase}
            label={phaseLabels[phase]}
            selected={props.phase === phase}
            onPress={() => { props.onPhase(props.phase === phase ? null : phase); }}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {periods.map((period) => (
          <FilterChip
            key={period}
            label={periodLabels[period]}
            selected={props.period === period}
            onPress={() => { props.onPeriod(props.period === period ? null : period); }}
          />
        ))}
        <FilterChip label="Hoje" selected={props.date === today} onPress={() => { props.onDate(props.date === today ? null : today); }} />
        <FilterChip
          label="Amanhã"
          selected={props.date === tomorrow}
          onPress={() => { props.onDate(props.date === tomorrow ? null : tomorrow); }}
        />
        <FilterChip
          label="Percurso acessível"
          selected={props.accessibleOnly}
          disabled={!props.premium}
          onPress={() => { props.onAccessible(!props.accessibleOnly); }}
        />
      </ScrollView>
      {props.premium ? null : (
        <Text variant="label" color={colors.textSecondary}>
          Filtro de percurso acessível disponível no Premium.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  row: {
    gap: spacing.sm,
  },
});
