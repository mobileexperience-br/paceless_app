import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckCircle2, Link, RefreshCw, Unlink, Watch } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { IconBadge } from '@/components/IconBadge';
import { InlineError } from '@/components/InlineError';
import { ListRow } from '@/components/ListRow';
import { Text } from '@/components/Text';
import type { WatchCardState } from '@/lib/watchCardState';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface WatchProviderCardProps {
  label: string;
  state: WatchCardState;
  error: string | null;
  onPrimary: () => void;
  onDisconnect: () => void;
}

export function WatchProviderCard({ label, state, error, onPrimary, onDisconnect }: WatchProviderCardProps): ReactElement {
  const { colors } = useTheme();
  const iconProps = { size: sizes.iconMd, strokeWidth: sizes.iconStroke };
  const badgeProps = { size: sizes.iconLg, strokeWidth: sizes.iconStroke };
  const reconnect = state.primary === 'reconnect';
  return (
    <Card flush>
      <ListRow
        title={label}
        {...(state.danger ? {} : { subtitle: state.subtitle })}
        accessibilityLabel={`${label}, ${state.subtitle}`}
        leading={
          <IconBadge tone="soft">
            {state.connected ? (
              <CheckCircle2 {...badgeProps} color={colors.primaryDeep} />
            ) : (
              <Watch {...badgeProps} color={colors.ink} />
            )}
          </IconBadge>
        }
      />
      <View style={styles.actions}>
        {state.danger ? (
          <Text
            variant="caption"
            color={colors.danger}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {state.subtitle}
          </Text>
        ) : null}
        {state.hint ? (
          <Text variant="caption" color={colors.textSecondary}>
            {state.hint}
          </Text>
        ) : null}
        {state.primary ? (
          <Button
            label={state.primaryLabel}
            icon={reconnect ? <RefreshCw {...iconProps} color={colors.onPrimary} /> : <Link {...iconProps} color={colors.onPrimary} />}
            disabled={state.primaryDisabled}
            busy={state.busy}
            accessibilityLabel={state.busy ? `Abrindo ${label} Connect` : reconnect ? `Reconectar ${label}` : `Conectar ${label}`}
            accessibilityHint={`Abre o ${label} Connect para autorizar`}
            onPress={onPrimary}
          />
        ) : null}
        {state.canDisconnect ? (
          <Button
            label="Desconectar"
            variant="secondary"
            icon={<Unlink {...iconProps} color={colors.ink} />}
            disabled={state.busy}
            accessibilityLabel={`Desconectar ${label}`}
            onPress={onDisconnect}
          />
        ) : null}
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
