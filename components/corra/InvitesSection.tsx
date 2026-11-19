import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Card, EmptyState, IconBadge, InlineError, ListRow } from '@/components';
import { formatEventDate } from '@/lib/corraFormat';
import { inviteStatusLabels } from '@/lib/corraInviteCopy';
import { useCorraInvites } from '@/hooks/useCorraInvites';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export function InvitesSection({ userId }: { userId: string }): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { data, loading, error } = useCorraInvites(true);

  if (loading && data.length === 0) {
    return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando convites" style={styles.loader} />;
  }
  return (
    <View style={styles.section}>
      <InlineError message={error} />
      {data.length === 0 ? (
        <EmptyState
          icon={
            <IconBadge>
              <MessageCircle size={sizes.iconLg} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
            </IconBadge>
          }
          title="Nenhum convite ainda"
          description="Na aba Pessoas, convide alguém da sua fase para correr junto."
        />
      ) : (
        <Card flush>
          {data.map((invite, index) => (
            <ListRow
              key={invite.id}
              title={invite.senderId === userId ? 'Convite enviado' : 'Convite recebido'}
              subtitle={`${formatEventDate(invite.startsAt)} · ${invite.meetingPoint}`}
              value={inviteStatusLabels[invite.status]}
              showChevron
              divider={index < data.length - 1}
              onPress={() => { router.push(`/corra/invites/${invite.id}`); }}
            />
          ))}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
