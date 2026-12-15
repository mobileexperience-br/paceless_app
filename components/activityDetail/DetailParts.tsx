import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import { layout, sizes, spacing } from '@/theme';

interface DetailSectionProps {
  title: string;
  children: ReactNode;
}

export function DetailSection({ title, children }: DetailSectionProps): ReactElement {
  const { colors } = useTheme();
  return (
    <View style={[styles.section, { borderTopColor: colors.border }]}>
      <Text variant="title2" header style={styles.title}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export interface LabeledValue {
  label: string;
  value: string;
}

export function ValueRows({ rows }: { rows: readonly LabeledValue[] }): ReactElement {
  const { colors } = useTheme();
  return (
    <View style={styles.rows}>
      {rows.map((row) => (
        <View key={row.label} style={styles.valueRow}>
          <Text variant="body" color={colors.textSecondary}>
            {row.label}
          </Text>
          <Text variant="bodyStrong">{row.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function MetricGrid({ items }: { items: readonly LabeledValue[] }): ReactElement {
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <View key={item.label} style={[styles.cell, { borderBottomColor: colors.border }]}>
          <Text variant="caption" color={colors.textSecondary}>
            {item.label}
          </Text>
          <Text variant="metric" numberOfLines={1} adjustsFontSizeToFit>
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: layout.sectionGap,
    paddingTop: layout.sectionGap,
    borderTopWidth: sizes.hairline,
  },
  title: {
    marginBottom: spacing.lg,
  },
  rows: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  valueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.lg,
  },
  cell: {
    width: '50%',
    paddingVertical: spacing.md,
    gap: spacing.xs,
    borderBottomWidth: sizes.hairline,
  },
});
