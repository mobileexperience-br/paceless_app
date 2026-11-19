import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CheckCircle } from '@/components/CheckCircle';
import { Text } from '@/components/Text';
import { spacing } from '@/theme';

interface ConsentRowProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

export function ConsentRow({ checked, label, onToggle }: ConsentRowProps): ReactElement {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={styles.row}
    >
      <CheckCircle checked={checked} decorative />
      <View style={styles.text}>
        <Text variant="caption">{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
    paddingVertical: spacing.xs,
  },
  text: {
    flex: 1,
  },
});
