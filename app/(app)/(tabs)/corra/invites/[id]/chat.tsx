import { useMemo, type ReactElement } from 'react';
import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { EmptyState, Screen, ScreenHeader } from '@/components';
import { ChatThread } from '@/components/corra/ChatThread';
import { LoadFailed } from '@/components/corra/LoadFailed';
import { useCorraInvite } from '@/hooks/useCorraInvites';
import { useCorraPerson } from '@/hooks/useCorraPeople';
import { useSession } from '@/hooks/useSession';
import { useTheme } from '@/hooks/useTheme';

export default function InviteChatScreen(): ReactElement {
  const { colors } = useTheme();
  const { user } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const inviteId = typeof id === 'string' ? id : '';
  const { data: invite, loading, error, reload } = useCorraInvite(inviteId || null);
  const otherId = invite && user ? (invite.senderId === user.id ? invite.recipientId : invite.senderId) : null;
  const { data: other } = useCorraPerson(otherId);
  const names = useMemo(() => new Map(other ? [[other.userId, other.firstName]] : []), [other]);
  const thread = useMemo(() => ({ inviteId }), [inviteId]);
  const open = invite?.status === 'accepted' || invite?.status === 'done';

  const renderBody = (): ReactElement => {
    if (loading && !invite) return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando conversa" />;
    if (error && !invite) return <LoadFailed message={error} onRetry={() => void reload()} />;
    if (user && open) return <ChatThread thread={thread} userId={user.id} names={names} emptyText="Combine os detalhes do encontro." />;
    return <EmptyState title="Conversa indisponível" description="O chat abre quando o convite é aceito." />;
  };

  return (
    <Screen flush>
      <ScreenHeader showBack title={other?.firstName ?? 'Conversa'} fallbackHref="/corra" />
      {renderBody()}
    </Screen>
  );
}
