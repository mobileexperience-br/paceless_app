import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Watch } from 'lucide-react-native';
import { Dialog } from '@/components/dialog/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { InlineError } from '@/components/InlineError';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { WatchProviderCard } from '@/components/watches/WatchProviderCard';
import { useWatchConnections } from '@/hooks/useWatchConnections';
import { APPLE_WATCH_NOTE, failureMessage, returnMessage, watchProviders } from '@/lib/watchCopy';
import { parseReturn } from '@/lib/watchParse';
import { connectWatch, disconnectWatch, WATCH_INTEGRATIONS_ENABLED } from '@/lib/watchIntegrations';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { WatchProvider, WatchReturn } from '@/types/watch';

type ProviderMessages = Partial<Record<WatchProvider, string>>;

export default function WatchesScreen(): ReactElement {
  const { colors } = useTheme();
  const params = useLocalSearchParams();
  const { connections, loading, error, refresh } = useWatchConnections();
  const [busy, setBusy] = useState<WatchProvider | null>(null);
  const [messages, setMessages] = useState<ProviderMessages>({});
  const [notConfigured, setNotConfigured] = useState<WatchProvider[]>([]);
  const [disconnecting, setDisconnecting] = useState<WatchProvider | null>(null);
  const [returned, setReturned] = useState<WatchReturn | null>(null);
  const returnedNotice = returned && !returned.ok && returned.reason ? returnMessage(returned.reason) : null;
  const connectedConfirmed =
    returned?.ok === true &&
    !loading &&
    error === null &&
    connections.some((item) => item.provider === returned.provider && item.status === 'active');

  const parsed = parseReturn(params);
  const parsedKey = parsed === null ? null : JSON.stringify(parsed);
  if (parsed !== null && parsedKey !== JSON.stringify(returned)) setReturned(parsed);

  useEffect(() => {
    if (parsedKey === null) return;
    router.setParams({ provider: undefined, status: undefined, reason: undefined });
  }, [parsedKey]);

  useFocusEffect(
    useCallback(
      () => (): void => {
        setReturned(null);
      },
      [],
    ),
  );

  const setMessage = (provider: WatchProvider, message: string | null): void => {
    setMessages((current) => ({ ...current, [provider]: message ?? undefined }));
  };

  const connect = (provider: WatchProvider): void => {
    setBusy(provider);
    setMessage(provider, null);
    void connectWatch(provider).then((result) => {
      setBusy(null);
      if (result.ok) return;
      if (result.failure === 'not_configured') setNotConfigured((current) => [...current, provider]);
      setMessage(provider, failureMessage(result.failure));
    });
  };

  const disconnect = (provider: WatchProvider, deleteImported: boolean): void => {
    setDisconnecting(null);
    setBusy(provider);
    void disconnectWatch(provider, deleteImported).then((result) => {
      setBusy(null);
      if (!result.ok) setMessage(provider, failureMessage(result.failure));
      void refresh();
    });
  };

  const label = watchProviders.find((item) => item.id === disconnecting)?.label ?? '';

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Relógios conectados" />
      {WATCH_INTEGRATIONS_ENABLED ? (
        <View style={styles.body}>
          <Text variant="caption" color={colors.textSecondary}>
            {APPLE_WATCH_NOTE}
          </Text>
          {connectedConfirmed ? (
            <Text variant="captionStrong" color={colors.primaryDeep}>
              Relógio conectado.
            </Text>
          ) : null}
          <InlineError message={returnedNotice ?? error} />
          {watchProviders.map((info) => (
            <WatchProviderCard
              key={info.id}
              info={info}
              connection={connections.find((item) => item.provider === info.id) ?? null}
              notConfigured={notConfigured.includes(info.id)}
              busy={busy === info.id}
              error={messages[info.id] ?? null}
              onConnect={(): void => {
                connect(info.id);
              }}
              onDisconnect={(): void => {
                setDisconnecting(info.id);
              }}
            />
          ))}
        </View>
      ) : (
        <View style={styles.body}>
          <EmptyState
            icon={<Watch size={sizes.iconXl} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
            title="Indisponível por enquanto"
            description="A conexão com relógios pela nuvem ainda não está liberada."
          />
        </View>
      )}
      <Dialog
        visible={disconnecting !== null}
        title={`Desconectar ${label}?`}
        message="O Paceless para de importar treinos desse relógio. Os dados que já estão na marca continuam lá."
        actions={[
          {
            label: 'Desconectar e apagar importados',
            variant: 'danger',
            onPress: (): void => {
              if (disconnecting) disconnect(disconnecting, true);
            },
          },
          {
            label: 'Desconectar e manter treinos',
            variant: 'secondary',
            onPress: (): void => {
              if (disconnecting) disconnect(disconnecting, false);
            },
          },
          {
            label: 'Cancelar',
            variant: 'text',
            onPress: (): void => {
              setDisconnecting(null);
            },
          },
        ]}
        onDismiss={(): void => {
          setDisconnecting(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    gap: spacing.lg,
  },
});
