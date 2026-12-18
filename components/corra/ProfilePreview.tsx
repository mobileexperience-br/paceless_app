import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Text } from '@/components/Text';
import { PhaseBadge } from '@/components/corra/PhaseBadge';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { CorraPhase } from '@/types/corra';

interface ProfilePreviewProps {
  firstName: string;
  avatarUrl: string | null;
  phase: CorraPhase;
  planWeek: number | null;
  cityName: string | null;
}

export function ProfilePreview({ firstName, avatarUrl, phase, planWeek, cityName }: ProfilePreviewProps): ReactElement {
  const { colors } = useTheme();
  return (
    <Card style={styles.card}>
      <Text variant="captionStrong" color={colors.textSecondary}>
        Como os outros te veem
      </Text>
      <View style={styles.row}>
        <Avatar uri={avatarUrl} size={sizes.avatar} />
        <View style={styles.info}>
          <Text variant="bodyStrong">{firstName || 'Seu primeiro nome'}</Text>
          <Text variant="caption" color={colors.textSecondary}>
            {cityName ?? 'Escolha sua cidade'}
          </Text>
          <PhaseBadge phase={phase} planWeek={planWeek} />
        </View>
      </View>
      <Text variant="caption" color={colors.textSecondary}>
        Sobrenome, e-mail, telefone e localização nunca aparecem.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
});
