import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { createStyles, layout, sizes, spacing } from '@/theme';

interface ProfileLoadErrorProps {
  refreshing: boolean;
  onRetry: () => void;
}

export function ProfileLoadError({ refreshing, onRetry }: ProfileLoadErrorProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.container}>
      <Text variant="caption" color={colors.danger}>
        Não foi possível carregar seus dados.
      </Text>
      <Button
        variant="text"
        label={refreshing ? 'Tentando...' : 'Tentar novamente'}
        disabled={refreshing}
        onPress={onRetry}
      />
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    container: {
      padding: layout.cardPadding,
      gap: spacing.sm,
      alignItems: 'flex-start',
      borderBottomWidth: sizes.hairline,
      borderBottomColor: colors.border,
    },
  }),
);
