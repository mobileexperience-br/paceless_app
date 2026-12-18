import { useMemo, useState, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, EmptyState, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { LoadFailed } from '@/components/corra/LoadFailed';
import { RatingForm } from '@/components/corra/RatingForm';
import { ReportSheet } from '@/components/corra/ReportSheet';
import { SafetyActions } from '@/components/corra/SafetyActions';
import { formatEventDate } from '@/lib/corraFormat';
import { inviteStatusLabels } from '@/lib/corraInviteCopy';
import { useCorraCheckin } from '@/hooks/useCorraCheckin';
import { useCorraInvite } from '@/hooks/useCorraInvites';
import { useCorraInviteActions } from '@/hooks/useCorraInviteActions';
import { useCorraNow } from '@/hooks/useCorraNow';
import { useCorraPerson } from '@/hooks/useCorraPeople';
import { useSession } from '@/hooks/useSession';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function InviteScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useSession();
  const now = useCorraNow();
  const { id } = useLocalSearchParams<{ id: string }>();
  const inviteId = typeof id === 'string' ? id : '';
  const { data: invite, loading, error, reload } = useCorraInvite(inviteId || null);
  const userId = user?.id ?? null;
  const sender = invite?.senderId === userId;
  const otherId = invite ? (sender ? invite.recipientId : invite.senderId) : null;
  const { data: other } = useCorraPerson(otherId);
  const actions = useCorraInviteActions(invite, userId, reload);
  const [reporting, setReporting] = useState(false);
  const thread = useMemo(() => (inviteId ? { inviteId } : null), [inviteId]);
  const live = invite?.status === 'accepted' || invite?.status === 'done';
  const rating = useCorraCheckin(live ? thread : null, invite?.startsAt ?? null, null);

  const renderBody = (): ReactElement => {
    if (loading && !invite) return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando convite" />;
    if (!invite && error) return <LoadFailed message={error} onRetry={() => void reload()} />;
    if (!invite) return <EmptyState title="Convite indisponível" />;
    const name = other?.firstName ?? 'a outra pessoa';
    const started = invite.startsAt.getTime() <= now;
    const myConfirmation = sender ? invite.senderConfirmedAt : invite.recipientConfirmedAt;
    return (
      <>
        <Card style={styles.card}>
          <Text variant="captionStrong" color={colors.textSecondary}>
            {`${sender ? 'Você convidou' : 'Convite de'} ${name} · ${inviteStatusLabels[invite.status]}`}
          </Text>
          <Text variant="title3" header>
            {formatEventDate(invite.startsAt)}
          </Text>
          <Text variant="body">{invite.meetingPoint}</Text>
          {invite.note ? <Text variant="caption" color={colors.textSecondary}>{invite.note}</Text> : null}
        </Card>
        {invite.status === 'pending' && !sender ? (
          <View style={styles.actions}>
            <Button label="Aceitar" disabled={actions.busy} onPress={() => void actions.respond('accepted')} />
            <Button label="Recusar" variant="secondary" disabled={actions.busy} onPress={() => void actions.respond('declined')} />
          </View>
        ) : null}
        {live ? (
          <Card flush>
            <ListRow
              title="Conversa"
              leading={<MessageCircle size={sizes.iconMd} color={colors.ink} strokeWidth={sizes.iconStroke} />}
              showChevron
              onPress={() => { router.push(`/corra/invites/${invite.id}/chat`); }}
            />
          </Card>
        ) : null}
        {invite.status === 'accepted' && started && !myConfirmation ? (
          <Button label="Confirmar que corremos juntos" disabled={actions.busy} onPress={() => void actions.confirmRun()} />
        ) : null}
        {invite.status === 'accepted' && myConfirmation ? (
          <Text variant="caption" color={colors.textSecondary}>{`Aguardando a confirmação de ${name}.`}</Text>
        ) : null}
        {live && started && !rating.rated ? (
          <RatingForm busy={rating.busy} error={rating.ratingError ?? rating.error} onSubmit={(score, feltSafe) => void rating.submitRating(score, feltSafe)} />
        ) : null}
        {live ? (
          <SafetyActions
            meeting={{ title: 'Corrida combinada', startsAt: invite.startsAt, place: invite.meetingPoint, withName: other?.firstName ?? null }}
            onReport={() => { setReporting(true); }}
          />
        ) : null}
        {sender && (invite.status === 'pending' || (invite.status === 'accepted' && !started)) ? (
          <Button label="Cancelar convite" variant="danger" disabled={actions.busy} onPress={() => void actions.respond('cancelled')} />
        ) : null}
      </>
    );
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Convite" fallbackHref="/corra" />
      <View style={styles.body}>{renderBody()}</View>
      <ReportSheet
        target={reporting && invite && otherId ? { inviteId: invite.id, targetUserId: otherId } : null}
        onClose={() => { setReporting(false); }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: spacing.md,
  },
  card: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
