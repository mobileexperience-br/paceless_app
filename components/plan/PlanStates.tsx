import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { CalendarPlus } from 'lucide-react-native';
import { Button, EmptyState, Text } from '@/components';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { useRouter } from 'expo-router';

export function PlanLoading(): ReactElement {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator accessibilityLabel="Carregando plano" color={colors.primaryDeep} />
      <Text variant="caption" color={colors.textSecondary} style={styles.waiting}>
        Verificando conexão...
      </Text>
    </View>
  );
}

interface PlanErrorProps {
  message: string;
  onRetry: () => void;
}

export function PlanError({ message, onRetry }: PlanErrorProps): ReactElement {
  return (
    <EmptyState
      title="Plano indisponível"
      description={message}
      action={<Button label="Tentar novamente" onPress={onRetry} />}
    />
  );
}

interface NoPlanStateProps {
  levelUnavailable?: boolean;
}

export function NoPlanState({ levelUnavailable = false }: NoPlanStateProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  if (levelUnavailable) {
    return (
      <EmptyState
        icon={<CalendarPlus size={sizes.iconHero} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />}
        title="Você ainda não tem um plano ativo"
        description="Seu plano ainda não está disponível para o seu nível. Você pode mudar o nível nas Configurações do plano."
        action={
          <Button
            label="Configurações do plano"
            onPress={() => {
              router.push('/plan/settings');
            }}
          />
        }
      />
    );
  }
  return (
    <EmptyState
      icon={<CalendarPlus size={sizes.iconHero} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />}
      title="Você ainda não tem um plano"
      description="Configure seus dias e objetivo para gerarmos seus treinos."
      action={
        <Button
          label="Configurar plano"
          onPress={() => {
            router.push('/plan/settings');
          }}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: layout.controlHeight,
  },
  waiting: {
    marginTop: spacing.sm,
  },
});
