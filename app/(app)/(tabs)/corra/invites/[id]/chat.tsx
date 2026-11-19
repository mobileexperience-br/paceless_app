import { useMemo, type ReactElement } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { EmptyState, Screen, ScreenHeader } from '@/components';
import { ChatThread } from '@/components/corra/ChatThread';
import { useCorraInvite } from '@/hooks/useCorraInvites';
import { useCorraPerson } from '@/hooks/useCorraPeople';
import { useSession } from '@/hooks/useSession';

export default function InviteChatScreen(): ReactElement {
  const { user } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const inviteId = typeof id === 'string' ? id : '';
  const { data: invite } = useCorraInvite(inviteId || null);
  const otherId = invite && user ? (invite.senderId === user.id ? invite.recipientId : invite.senderId) : null;
  const { data: other } = useCorraPerson(otherId);
  const names = useMemo(() => new Map(other ? [[other.userId, other.firstName]] : []), [other]);
  const thread = useMemo(() => ({ inviteId }), [inviteId]);
  const open = invite?.status === 'accepted' || invite?.status === 'done';

  return (
    <Screen flush>
      <ScreenHeader showBack title={other?.firstName ?? 'Conversa'} fallbackHref="/corra" />
      {user && open ? (
        <ChatThread thread={thread} userId={user.id} names={names} emptyText="Combine os detalhes do encontro." />
      ) : (
        <EmptyState title="Conversa indisponível" description="O chat abre quando o convite é aceito." />
      )}
    </Screen>
  );
}
