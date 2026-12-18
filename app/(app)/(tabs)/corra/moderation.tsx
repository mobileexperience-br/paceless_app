import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { EmptyState, Screen, ScreenHeader } from '@/components';
import { ModerationCard } from '@/components/corra/ModerationCard';
import type { ModerationAction } from '@/lib/corraModeration';
import { corraJuntoEnabled } from '@/lib/featureFlags';
import { useCorraModeration } from '@/hooks/useCorraModeration';
import { useDialog } from '@/hooks/useDialog';
import { useCorraNow } from '@/hooks/useCorraNow';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

const destructive: ReadonlySet<ModerationAction> = new Set<ModerationAction>(['ban', 'suspend', 'remove_event']);

export default function ModerationScreen(): ReactElement {
  const { colors } = useTheme();
  const dialog = useDialog();
  const moderation = useCorraModeration();
  const now = useCorraNow();
  if (!corraJuntoEnabled) return <Redirect href="/" />;

  const act = async (reportId: string, action: ModerationAction): Promise<void> => {
    if (destructive.has(action)) {
      const ok = await dialog.confirm({ title: 'Confirmar ação?', message: 'A ação vale na hora.', confirmLabel: 'Confirmar', destructive: true });
      if (!ok) return;
    }
    const failure = await moderation.resolve(reportId, action);
    if (failure) await dialog.alert({ title: 'Não foi possível concluir', message: failure });
  };

  const renderBody = (): ReactElement => {
    if (moderation.loading) return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando fila" style={styles.loader} />;
    if (!moderation.data.allowed) return <EmptyState title="Acesso restrito" description="Esta área é só para a equipe de moderação." />;
    if (moderation.data.queue.length === 0) return <EmptyState title="Fila vazia" description="Nenhuma denúncia aguardando revisão." />;
    return (
      <>
        {moderation.data.queue.map((item) => (
          <ModerationCard key={item.id} item={item} busy={moderation.busy} now={now} onAction={(action) => void act(item.id, action)} />
        ))}
      </>
    );
  };

  return (
    <Screen scroll flush edges={['top', 'left', 'right']}>
      <ScreenHeader showBack title="Moderação" fallbackHref="/corra/settings" />
      <View style={styles.body}>{renderBody()}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: spacing.md,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
