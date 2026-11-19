import type { ReactElement } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { MIN_TOUCH_TARGET } from '@/components/touch';
import { createStyles, radius, spacing } from '@/theme';
import { useThemedStyles } from '@/hooks/useTheme';

interface FilterChipProps {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export function FilterChip({ label, selected, disabled = false, onPress }: FilterChipProps): ReactElement {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
      style={[styles.chip, selected ? styles.selected : null, disabled ? styles.disabled : null]}
    >
      <Text variant="captionStrong">{label}</Text>
    </Pressable>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    chip: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    selected: {
      backgroundColor: colors.primarySoft,
      borderColor: colors.primaryDeep,
    },
    disabled: {
      opacity: 0.4,
    },
  }),
);
