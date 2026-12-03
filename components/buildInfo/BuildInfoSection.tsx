import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { createStyles, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { InfoSection } from '@/lib/buildInfoSections';

interface BuildInfoSectionProps {
  section: InfoSection;
}

export function BuildInfoSection({ section }: BuildInfoSectionProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text variant="captionStrong" color={colors.primaryDeep}>
        {section.title.toUpperCase()}
      </Text>
      {section.rows.map((item) => (
        <View key={item.label} style={styles.row}>
          <Text variant="caption" color={colors.textSecondary} style={styles.label}>
            {item.label}
          </Text>
          <Text variant="captionStrong" style={styles.value} selectable>
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    section: {
      gap: spacing.xs,
      paddingVertical: spacing.md,
      borderTopWidth: sizes.hairline,
      borderTopColor: colors.border,
    },
    row: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    label: {
      flex: 2,
    },
    value: {
      flex: 3,
      textAlign: 'right',
    },
  }),
);
