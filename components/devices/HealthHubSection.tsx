import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Watch } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { InlineError } from '@/components/InlineError';
import { ListRow } from '@/components/ListRow';
import { Text } from '@/components/Text';
import { BrandGuide } from '@/components/devices/BrandGuide';
import { DisconnectDialog } from '@/components/devices/DisconnectDialog';
import { HubCard } from '@/components/devices/HubCard';
import { SectionHeader } from '@/components/devices/SectionHeader';
import { providerLabels } from '@/lib/healthHubLabels';
import type { HealthHub } from '@/hooks/useHealthHub';
import { openHubSettings, openStoreForUpdate } from '@/lib/platform/healthHub';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

const REVOKE_HINT = 'Para revogar as permissões, toque em Gerenciar permissões.';

interface HealthHubSectionProps {
  hub: HealthHub;
}

export function HealthHubSection({ hub }: HealthHubSectionProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const [disconnectOpen, setDisconnectOpen] = useState<boolean>(false);
  const [showRevokeHint, setShowRevokeHint] = useState<boolean>(false);
  const now = new Date();
  const { provider } = hub;
  const label = provider ? providerLabels[provider] : '';
  const emptyIcon = <Watch size={sizes.iconXl} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />;

  const disconnect = (removeData: boolean): void => {
    setDisconnectOpen(false);
    void hub.disconnect(removeData).then(() => {
      if (provider === 'health_connect') setShowRevokeHint(true);
    });
  };

  return (
    <View style={styles.section}>
      <SectionHeader title="App de saúde" />
      {provider === null ? (
        <EmptyState
          icon={emptyIcon}
          title="App de saúde"
          description="Conecte o Apple Saúde ou o Health Connect pelo app no celular."
        />
      ) : hub.availability === 'unsupported' ? (
        <EmptyState
          icon={emptyIcon}
          title="Indisponível neste aparelho"
          description={
            provider === 'healthkit'
              ? 'O app Saúde não está disponível neste aparelho.'
              : 'Seu Android não é compatível com o Health Connect.'
          }
        />
      ) : hub.availability !== null ? (
        <>
          {hub.loadError !== null && hub.connection === null ? (
            <View style={styles.section}>
              <InlineError message={hub.loadError} />
              <Button
                label="Tentar de novo"
                variant="text"
                onPress={(): void => {
                  void hub.refresh();
                }}
              />
            </View>
          ) : (
            <HubCard
              provider={provider}
              availability={hub.availability}
              connection={hub.connection}
              syncing={hub.syncing}
              lastImported={hub.lastImported}
              loading={!hub.loaded}
              now={now}
              onConnect={(): void => {
                router.push('/profile/health-consent');
              }}
              onSync={(): void => {
                void hub.sync();
              }}
              onDisconnect={(): void => {
                setDisconnectOpen(true);
              }}
              onOpenStore={(): void => {
                void openStoreForUpdate();
              }}
            />
          )}
          <InlineError message={hub.error} />
          {showRevokeHint ? (
            <Text variant="caption" color={colors.textSecondary}>
              {REVOKE_HINT}
            </Text>
          ) : null}
          <Card flush>
            <ListRow
              title="Gerenciar permissões"
              external
              onPress={(): void => {
                void openHubSettings();
              }}
            />
          </Card>
          <BrandGuide provider={provider} />
        </>
      ) : null}
      <DisconnectDialog
        label={label}
        message={`O Paceless para de importar e de gravar treinos. Os dados que já estão no ${label} continuam lá.`}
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
});
