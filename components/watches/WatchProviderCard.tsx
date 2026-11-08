import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Link, RefreshCw, Unlink, Watch } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IconBadge } from '@/components/IconBadge';
import { InlineError } from '@/components/InlineError';
import { ListRow } from '@/components/ListRow';
import {
  lastSyncLabel,
  NOT_CONFIGURED_LABEL,
  RECONNECT_LABEL,
  type WatchProviderInfo,
} from '@/lib/watchCopy';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { WatchConnection } from '@/types/watch';

interface WatchProviderCardProps {
  info: WatchProviderInfo;
  connection: WatchConnection | null;
  notConfigured: boolean;
  busy: boolean;
  error: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
}

function subtitleOf(info: WatchProviderInfo, connection: WatchConnection | null, notConfigured: boolean): string {
  if (connection?.status === 'reconnect_required') return RECONNECT_LABEL;
  if (connection) return `Conectado. ${lastSyncLabel(connection.lastSyncAt)}`;
  if (notConfigured) return NOT_CONFIGURED_LABEL;
  return info.description;
}

export function WatchProviderCard({
  info,
  connection,
  notConfigured,
  busy,
  error,
  onConnect,
  onDisconnect,
}: WatchProviderCardProps): ReactElement {
  const { colors } = useTheme();
  const needsReconnect = connection?.status === 'reconnect_required';
  const iconProps = { size: sizes.iconMd, strokeWidth: sizes.iconStroke };
  return (
    <Card flush>
      <ListRow
        title={info.comingSoon ? `${info.label} (em breve o envio de treinos)` : info.label}
        subtitle={subtitleOf(info, connection, notConfigured)}
        leading={
          <IconBadge tone="soft">
            <Watch size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
          </IconBadge>
        }
      />
      <View style={styles.actions}>
        {connection ? (
          <>
            {needsReconnect ? (
              <Button
                label={busy ? 'Abrindo...' : 'Reconectar'}
                icon={<RefreshCw {...iconProps} color={colors.onPrimary} />}
                disabled={busy}
                onPress={onConnect}
              />
            ) : null}
            <Button
              label="Desconectar"
              variant="secondary"
              icon={<Unlink {...iconProps} color={colors.ink} />}
              disabled={busy}
              onPress={onDisconnect}
            />
          </>
        ) : (
          <Button
            label={busy ? 'Abrindo...' : 'Conectar'}
            icon={<Link {...iconProps} color={colors.onPrimary} />}
            disabled={busy || notConfigured}
            onPress={onConnect}
          />
        )}
        <InlineError message={error} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
});
