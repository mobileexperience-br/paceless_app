import { useCallback, useState, type ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, InlineError, Text } from '@/components';
import { appealReport, fetchStanding } from '@/lib/corraAccountQueries';
import { messageOf, useCorraLoad } from '@/hooks/useCorraLoad';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { Standing } from '@/types/corra';

const statusText: Record<string, string> = {
  suspended: 'Seu perfil está suspenso enquanto a equipe revisa uma denúncia.',
  banned: 'Seu perfil foi banido do Corra Junto.',
};

export function StandingCard(): ReactElement | null {
  const { colors } = useTheme();
  const load = useCallback(() => fetchStanding(), []);
  const { data, reload } = useCorraLoad<Standing | null>(load, null);
  const [error, setError] = useState<string | null>(null);
  if (!data || (data.status !== 'suspended' && data.status !== 'banned')) return null;
  const appealed = data.reportStatus === 'appealed';

  const appeal = async (): Promise<void> => {
    if (!data.reportId) return;
    try {
      await appealReport(data.reportId);
      setError(null);
      await reload();
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  return (
    <Card style={styles.card}>
      <Text variant="bodyStrong" color={colors.danger}>
        {statusText[data.status]}
      </Text>
      <Text variant="caption" color={colors.textSecondary}>
        {appealed ? 'Seu pedido de revisão foi recebido. Resposta em até 24 horas.' : 'Se achar que foi um engano, peça revisão.'}
      </Text>
      <InlineError message={error} />
      {data.reportId && !appealed ? <Button label="Pedir revisão" variant="secondary" onPress={() => void appeal()} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
});
