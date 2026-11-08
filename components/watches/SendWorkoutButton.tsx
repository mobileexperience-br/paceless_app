import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Send } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { InlineError } from '@/components/InlineError';
import { Text } from '@/components/Text';
import { useWatchConnections } from '@/hooks/useWatchConnections';
import { localToday } from '@/lib/planDates';
import { failureMessage, sentLabel, watchProviders } from '@/lib/watchCopy';
import { sendWorkoutToWatch, WATCH_INTEGRATIONS_ENABLED } from '@/lib/watchIntegrations';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { WatchProvider } from '@/types/watch';

interface SendWorkoutButtonProps {
  sessionId: string;
}

export function SendWorkoutButton({ sessionId }: SendWorkoutButtonProps): ReactElement | null {
  const { colors } = useTheme();
  const { connections } = useWatchConnections();
  const [sending, setSending] = useState<WatchProvider | null>(null);
  const [sent, setSent] = useState<WatchProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!WATCH_INTEGRATIONS_ENABLED) return null;

  const targets = watchProviders.filter(
    (info) =>
      info.exportsWorkouts && connections.some((item) => item.provider === info.id && item.status === 'active'),
  );
  if (targets.length === 0) return null;

  const send = (provider: WatchProvider): void => {
    setSending(provider);
    setError(null);
    setSent(null);
    void sendWorkoutToWatch(sessionId, provider, localToday()).then((result) => {
      setSending(null);
      if (result.ok) setSent(provider);
      else setError(failureMessage(result.failure));
    });
  };

  return (
    <View style={styles.container}>
      {targets.map((info) => (
        <Button
          key={info.id}
          label={
            sending === info.id
              ? 'Enviando...'
              : targets.length > 1
                ? `Enviar para o ${info.label}`
                : 'Enviar para o relógio'
          }
          variant="secondary"
          icon={<Send size={18} color={colors.ink} />}
          disabled={sending !== null}
          onPress={(): void => {
            send(info.id);
          }}
        />
      ))}
      {sent ? (
        <Text variant="caption" color={colors.primaryDeep} center>
          {sentLabel(sent)}
        </Text>
      ) : null}
      <InlineError message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
});
