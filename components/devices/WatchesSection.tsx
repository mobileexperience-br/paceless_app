import { useCallback, useState, type ReactElement } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/dialog/Dialog';
import { InlineError } from '@/components/InlineError';
import { Text } from '@/components/Text';
import { DisconnectDialog } from '@/components/devices/DisconnectDialog';
import { SectionHeader } from '@/components/devices/SectionHeader';
import { WatchProviderCard } from '@/components/watches/WatchProviderCard';
import { useImportedCount } from '@/hooks/useImportedCount';
import { useWatchConnections } from '@/hooks/useWatchConnections';
import { useWatchReturn } from '@/hooks/useWatchReturn';
import { garminCardState } from '@/lib/watchCardState';
import {
  CONNECT_DIALOG_MESSAGE,
  CONNECT_DIALOG_TITLE,
  CONNECTED_BANNER,
  DISCONNECT_MESSAGE,
  failureMessage,
  liveWatchProviders,
  returnMessage,
} from '@/lib/watchCopy';
import { connectWatch, disconnectWatch } from '@/lib/watchIntegrations';
import { radius, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { WatchProviderInfo } from '@/lib/watchCopy';

interface WatchesSectionProps {
  platformNote: string | null;
}

const garmin = liveWatchProviders.find((item) => item.id === 'garmin');

export function WatchesSection({ platformNote }: WatchesSectionProps): ReactElement | null {
  if (!garmin) return null;
  return <GarminSection info={garmin} platformNote={platformNote} />;
}

function GarminSection({ info, platformNote }: WatchesSectionProps & { info: WatchProviderInfo }): ReactElement {
  const { colors } = useTheme();
  const { connections, loading, error, refresh } = useWatchConnections();
  const { returned, accept, reset } = useWatchReturn();
  const [busy, setBusy] = useState<boolean>(false);
  const [message, setMessage] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState<boolean>(false);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const [disconnectOpen, setDisconnectOpen] = useState<boolean>(false);
  useFocusEffect(
    useCallback(() => {
      setMessage(null);
      setNotConfigured(false);
    }, []),
  );
  const connection = connections.find((item) => item.provider === info.id) ?? null;
  const imported = useImportedCount(info.id, connection !== null);
  const ownReturn = returned?.provider === info.id ? returned : null;
  const confirmed = ownReturn?.ok === true && !loading && error === null && connection?.status === 'active';
  const denied = ownReturn?.reason === 'denied';
  const returnError =
    ownReturn && !ownReturn.ok && ownReturn.reason && !denied && ownReturn.reason !== 'not_configured'
      ? returnMessage(ownReturn.reason)
      : null;

  const state = garminCardState({
    description: info.description,
    connection,
    busy,
    notConfigured: notConfigured || ownReturn?.reason === 'not_configured',
    loading: loading && ownReturn?.ok !== true,
    confirming: loading && ownReturn?.ok === true,
    loadError: error !== null,
    count: imported.count,
    now: new Date(),
  });

  const connect = (): void => {
    setConfirmOpen(false);
    setBusy(true);
    setMessage(null);
    reset();
    void connectWatch(info.id).then((result) => {
      setBusy(false);
      if (result.ok) {
        if (result.returned === null || accept(result.returned)) void refresh();
        return;
      }
      if (result.failure === 'not_configured') setNotConfigured(true);
      else setMessage(failureMessage(result.failure));
    });
  };

  const disconnect = (deleteImported: boolean): void => {
    setDisconnectOpen(false);
    setBusy(true);
    setMessage(null);
    void disconnectWatch(info.id, deleteImported).then((result) => {
      setBusy(false);
      if (!result.ok) setMessage(failureMessage(result.failure));
      else AccessibilityInfo.announceForAccessibility(`${info.label} desconectado`);
      void refresh();
      void imported.refresh();
    });
  };

  return (
    <View style={styles.section}>
      <SectionHeader title="Relógios" />
      {confirmed ? (
        <View style={[styles.banner, { backgroundColor: colors.primarySoft }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <Text variant="captionStrong" color={colors.primaryDeep}>
            {CONNECTED_BANNER}
          </Text>
        </View>
      ) : null}
      {denied ? (
        <Text variant="caption" color={colors.textSecondary} accessibilityLiveRegion="polite">
          {returnMessage('denied')}
        </Text>
      ) : null}
      <InlineError message={returnError} />
      {error !== null ? (
        <View>
          <InlineError message={error} />
          <Button
            label="Tentar de novo"
            variant="text"
            onPress={(): void => {
              void refresh();
            }}
          />
        </View>
      ) : null}
      <WatchProviderCard
        label={info.label}
        state={state}
        error={message}
        onPrimary={(): void => {
          setConfirmOpen(true);
        }}
        onDisconnect={(): void => {
          setDisconnectOpen(true);
        }}
      />
      {platformNote ? (
        <Text variant="caption" color={colors.textSecondary}>
          {platformNote}
        </Text>
      ) : null}
      <Dialog
        visible={confirmOpen}
        title={CONNECT_DIALOG_TITLE}
        message={CONNECT_DIALOG_MESSAGE}
        actions={[
          { label: 'Continuar', variant: 'primary', onPress: connect },
          { label: 'Cancelar', variant: 'text', onPress: (): void => { setConfirmOpen(false); } },
        ]}
        onDismiss={(): void => {
          setConfirmOpen(false);
        }}
      />
      <DisconnectDialog
        label={info.label}
        message={DISCONNECT_MESSAGE}
        visible={disconnectOpen}
        onChoose={disconnect}
        onDismiss={(): void => {
          setDisconnectOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.lg,
  },
  banner: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
