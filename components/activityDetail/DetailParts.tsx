import { useState, type ReactElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Info, type LucideIcon } from 'lucide-react-native';
import { Dialog } from '@/components/dialog/Dialog';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import { layout, radius, shadows, sizes, spacing } from '@/theme';

interface DetailSectionProps {
  title: string;
  icon: LucideIcon;
  info?: string;
  children: ReactNode;
}

export function DetailSection({ title, icon: Icon, info, children }: DetailSectionProps): ReactElement {
  const { colors, scheme } = useTheme();
  const [open, setOpen] = useState(false);
  const surface = scheme === 'dark' ? { borderWidth: sizes.hairline, borderColor: colors.border } : shadows.card;
  return (
    <View style={[styles.section, surface, { backgroundColor: colors.surface }]}>
      <View style={styles.titleRow}>
        <Icon size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
        <Text variant="title3" header style={styles.titleText}>
          {title}
        </Text>
        {info !== undefined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`O que significa ${title}`}
            hitSlop={sizes.hitSlop}
            onPress={() => { setOpen(true); }}
            style={styles.info}
          >
            <Info size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
          </Pressable>
        ) : null}
      </View>
      {children}
      {info !== undefined ? (
        <Dialog
          visible={open}
          title={title}
          message={info}
          actions={[{ label: 'Entendi', variant: 'primary', onPress: (): void => { setOpen(false); } }]}
          onDismiss={() => { setOpen(false); }}
        />
      ) : null}
    </View>
  );
}

export interface LabeledValue {
  label: string;
  value: string;
}

export function ValueRows({ rows }: { rows: readonly LabeledValue[] }): ReactElement | null {
  const { colors } = useTheme();
  if (rows.length === 0) return null;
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

interface MetricRowProps {
  items: readonly LabeledValue[];
  hero?: boolean;
}

export function MetricRow({ items, hero = false }: MetricRowProps): ReactElement | null {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  if (items.length === 0) return null;
  const stacked = fontScale > sizes.fontScaleSingleColumn;
  return (
    <View style={[styles.metricRow, stacked && styles.stacked]}>
      {items.map((item) => (
        <View key={item.label} style={[styles.metric, !stacked && styles.metricFlex]}>
          <Text variant="caption" color={colors.textSecondary}>
            {item.label}
          </Text>
          <Text variant={hero ? 'metricHero' : 'metric'} style={styles.tabular}>
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: layout.cardGap,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  titleText: {
    flex: 1,
  },
  info: {
    width: sizes.touchTarget,
    height: sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -spacing.md,
    marginRight: -spacing.md,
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
  metricRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  stacked: {
    flexDirection: 'column',
  },
  metric: {
    gap: spacing.xs,
  },
  metricFlex: {
    flex: 1,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
