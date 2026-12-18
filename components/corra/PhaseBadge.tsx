import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { phaseLabel } from '@/lib/corraPhase';
import { createStyles, radius, spacing } from '@/theme';
import { useThemedStyles } from '@/hooks/useTheme';
import type { CorraPhase } from '@/types/corra';

interface PhaseBadgeProps {
  phase: CorraPhase;
  planWeek?: number | null;
  label?: string;
}

export function PhaseBadge({ phase, planWeek = null, label }: PhaseBadgeProps): ReactElement {
  const styles = useThemedStyles(makeStyles);
  const text = label ?? phaseLabel(phase, planWeek);
  return (
    <View style={styles.badge} accessible accessibilityLabel={`Fase: ${text}`}>
      <Text variant="label" style={styles.text}>
        {text}
      </Text>
    </View>
  );
}

export function TagBadge({ text }: { text: string }): ReactElement {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.badge, styles.neutral]} accessible accessibilityLabel={text}>
      <Text variant="label">{text}</Text>
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    badge: {
      alignSelf: 'flex-start',
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radius.full,
      backgroundColor: colors.primarySoft,
    },
    neutral: {
      backgroundColor: colors.track,
    },
    text: {
      color: colors.primaryDeep,
    },
  }),
);
