import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { createStyles, layout, sizes, spacing } from '@/theme';

interface ProfileLoadErrorProps {
  refreshing: boolean;
  offline: boolean;
  message?: string;
  onRetry: () => void;
}

const genericMessage = 'Não foi possível carregar seus dados.';

export function ProfileLoadError({ refreshing, offline, message, onRetry }: ProfileLoadErrorProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.container}>
      <Text variant="caption" color={colors.danger}>
        {message ?? (offline ? OFFLINE_MESSAGE : genericMessage)}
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
