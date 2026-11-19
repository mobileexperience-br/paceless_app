import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text } from '@/components';
import { TagBadge } from '@/components/corra/PhaseBadge';
import { reportReasonLabels } from '@/lib/corraCopy';
import { formatEventDate } from '@/lib/corraFormat';
import type { ModerationAction } from '@/lib/corraModeration';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { ModerationItem } from '@/types/corra';

interface ModerationCardProps {
  item: ModerationItem;
  busy: boolean;
  now: number;
  onAction: (action: ModerationAction) => void;
}

interface ActionOption {
  action: ModerationAction;
  label: string;
  available: (item: ModerationItem) => boolean;
}

const options: readonly ActionOption[] = [
  { action: 'dismiss', label: 'Dispensar', available: () => true },
  { action: 'reinstate', label: 'Reativar perfil', available: (item) => item.targetUserId !== null && item.status === 'appealed' },
  { action: 'hide_message', label: 'Ocultar mensagem', available: (item) => item.messageId !== null },
  { action: 'suspend', label: 'Suspender', available: (item) => item.targetUserId !== null },
  { action: 'remove_event', label: 'Remover evento', available: (item) => item.eventId !== null },
  { action: 'ban', label: 'Banir', available: (item) => item.targetUserId !== null },
];

export function ModerationCard({ item, busy, now, onAction }: ModerationCardProps): ReactElement {
  const { colors } = useTheme();
  return (
    <Card style={styles.card}>
      <View style={styles.badges}>
        <TagBadge text={item.severity === 'high' ? 'Grave' : 'Normal'} />
        {item.status === 'appealed' ? <TagBadge text="Pedido de revisão" /> : null}
      </View>
      <Text variant="bodyStrong">{`${reportReasonLabels[item.reason]} · ${item.targetFirstName ?? 'sem alvo'}`}</Text>
      <Text variant="caption" color={item.dueAt.getTime() < now ? colors.danger : colors.textSecondary}>
        {`Prazo: ${formatEventDate(item.dueAt)}`}
      </Text>
      {item.details ? <Text variant="caption">{item.details}</Text> : null}
      {item.context.length > 0 ? (
        <View style={styles.context}>
          {item.context.map((message) => (
            <Text key={message.id} variant="caption" color={colors.textSecondary}>
              {`${formatEventDate(message.createdAt)}: ${message.body}`}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={styles.actions}>
        {options
          .filter((option) => option.available(item))
          .map((option) => (
            <Button
              key={option.action}
              label={option.label}
              variant={option.action === 'ban' ? 'danger' : 'secondary'}
              disabled={busy}
              onPress={() => { onAction(option.action); }}
            />
          ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  context: {
    gap: spacing.xs,
  },
  actions: {
    gap: spacing.sm,
  },
});
