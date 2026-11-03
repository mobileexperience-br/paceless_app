import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Text } from '@/components/Text';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface NoPlanCardProps {
  levelUnavailable: boolean;
}

export function NoPlanCard({ levelUnavailable }: NoPlanCardProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  if (levelUnavailable) {
    return (
      <Card>
        <Text variant="title3">Você ainda não tem um plano ativo</Text>
        <Text variant="caption" color={colors.textSecondary} style={styles.text}>
          Seu plano ainda não está disponível para o seu nível. Você pode mudar o nível nas Configurações do plano.
        </Text>
        <Button
          label="Configurações do plano"
          style={styles.button}
          onPress={() => { router.push('/plan/settings'); }}
        />
      </Card>
    );
  }
  return (
    <Card>
      <Text variant="title3">Você ainda não tem um plano ativo</Text>
      <Text variant="caption" color={colors.textSecondary} style={styles.text}>
        Responda algumas perguntas e gere um plano para começar.
      </Text>
      <Button
        label="Criar meu plano"
        style={styles.button}
        onPress={() => { router.push('/plan/settings'); }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  text: {
    marginTop: spacing.xs,
  },
  button: {
    marginTop: spacing.md,
  },
});
