import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from '@/components';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

const NOT_FOUND_TIPS: readonly string[] = [
  'Molhe os eletrodos da cinta e vista-a no peito.',
  'Se usa relógio, ative a transmissão de frequência cardíaca nele.',
  'Desconecte a cinta de outros apps (Garmin, Polar etc.).',
  'Mantenha a cinta perto do celular.',
];

interface StrapNotFoundProps {
  onRetry: () => void;
}

export function StrapNotFound({ onRetry }: StrapNotFoundProps): ReactElement {
  const { colors } = useTheme();
  return (
    <View style={styles.panel}>
      <Text variant="bodyStrong">Nenhuma cinta encontrada.</Text>
      {NOT_FOUND_TIPS.map((tip) => (
        <Text key={tip} variant="caption" color={colors.textSecondary}>
          {tip}
        </Text>
      ))}
      <Button label="Procurar de novo" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
