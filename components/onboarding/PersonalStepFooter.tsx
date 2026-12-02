import type { ReactElement } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Button, InlineError } from '@/components';
import { createStyles, layout, spacing } from '@/theme';
import { useThemedStyles } from '@/hooks/useTheme';

interface PersonalStepFooterProps {
  label: string;
  disabled: boolean;
  error: string | null;
  onPress: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
}

export function PersonalStepFooter({ label, disabled, error, onPress, onLayout }: PersonalStepFooterProps): ReactElement {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.footer} onLayout={onLayout}>
      <InlineError message={error} />
      <Button label={label} disabled={disabled} onPress={onPress} />
    </View>
  );
}

const makeStyles = createStyles(() =>
  StyleSheet.create({
    footer: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
      gap: spacing.sm,
    },
  }),
);
