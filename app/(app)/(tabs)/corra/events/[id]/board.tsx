import { useMemo, type ReactElement } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { Bell, BellOff } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { EmptyState, Screen, ScreenHeader } from '@/components';
import { ChatThread } from '@/components/corra/ChatThread';
import { LoadFailed } from '@/components/corra/LoadFailed';
import { MIN_TOUCH_TARGET } from '@/components/touch';
import { setBoardMuted } from '@/lib/corraQueries';
import { useCorraEvent } from '@/hooks/useCorraEvent';
import { messageOf } from '@/hooks/useCorraLoad';
import { useDialog } from '@/hooks/useDialog';
import { useSession } from '@/hooks/useSession';
import { sizes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function BoardScreen(): ReactElement {
  const { colors } = useTheme();
  const { user } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = typeof id === 'string' ? id : '';
  const dialog = useDialog();
  const { data, loading, error, reload } = useCorraEvent(eventId || null);
  const names = useMemo(() => new Map(data.people.map((person) => [person.userId, person.firstName])), [data.people]);
  const thread = useMemo(() => ({ eventId }), [eventId]);
  const muted = data.event?.muted ?? false;
  const toggleMute = async (): Promise<void> => {
    if (!user) return;
    try {
      await setBoardMuted(eventId, user.id, !muted);
    } catch (caught) {
      await dialog.alert({ title: 'Não foi possível atualizar o mural', message: messageOf(caught) });
      return;
    }
    await reload();
  };
  const Icon = muted ? BellOff : Bell;

  const renderBody = (): ReactElement => {
    if (loading && !data.event) return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando" />;
    if (error && !data.event) return <LoadFailed message={error} onRetry={() => void reload()} />;
    if (user && eventId && data.event?.joined) {
      return <ChatThread thread={thread} userId={user.id} names={names} emptyText="Combine detalhes do encontro com o grupo." />;
    }
    return <EmptyState title="Mural só para confirmados" description="Confirme presença no evento para ver e enviar mensagens." />;
  };

  return (
    <Screen flush>
      <ScreenHeader
        showBack
        title="Mural"
        fallbackHref="/corra"
        trailing={
          data.event?.joined ? (
            <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel={muted ? 'Reativar notificações do mural' : 'Silenciar mural'} onPress={() => void toggleMute()}>
              <Icon size={sizes.iconMd} color={colors.ink} strokeWidth={sizes.iconStroke} />
            </Pressable>
          ) : null
        }
      />
      {renderBody()}
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
