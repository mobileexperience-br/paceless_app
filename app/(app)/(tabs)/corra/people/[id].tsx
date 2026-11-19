import { useState, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ban, Flag } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar, Button, Card, EmptyState, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { PhaseBadge, TagBadge } from '@/components/corra/PhaseBadge';
import { ReportSheet } from '@/components/corra/ReportSheet';
import { avatarPublicUrl } from '@/lib/avatar';
import { badgeLabels } from '@/lib/corraBadges';
import { useCorraBlocks } from '@/hooks/useCorraBlocks';
import { useCorraPerson } from '@/hooks/useCorraPeople';
import { useDialog } from '@/hooks/useDialog';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function PersonScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const dialog = useDialog();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = typeof id === 'string' ? id : '';
  const { data: person, loading } = useCorraPerson(userId || null);
  const blocks = useCorraBlocks(false);
  const [reporting, setReporting] = useState(false);

  const block = async (): Promise<void> => {
    if (!person) return;
    const ok = await dialog.confirm({
      title: `Bloquear ${person.firstName}?`,
      message: 'Vocês deixam de ver perfis, eventos e mensagens um do outro. A pessoa não é avisada.',
      confirmLabel: 'Bloquear',
      destructive: true,
    });
    if (!ok) return;
    const failure = await blocks.block(person.userId);
    if (failure) {
      await dialog.alert({ title: 'Não foi possível bloquear', message: failure });
      return;
    }
    router.back();
  };

  const renderBody = (): ReactElement => {
    if (loading && !person) return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando perfil" />;
    if (!person) return <EmptyState title="Perfil indisponível" description="A pessoa pode ter pausado o perfil." />;
    return (
      <>
        <View style={styles.header}>
          <Avatar uri={avatarPublicUrl(person.avatarPath)} size={sizes.avatarXl} />
          <Text variant="title2" header>
            {person.firstName}
          </Text>
          <Text variant="caption" color={colors.textSecondary}>
            {`${person.cityName} · ${person.eventsAttended === 1 ? '1 evento' : `${person.eventsAttended} eventos`}`}
          </Text>
          <PhaseBadge phase={person.phase} planWeek={person.planWeek} />
        </View>
        {person.badges.length > 0 ? (
          <View style={styles.badges}>
            {person.badges.map((code) => (
              <TagBadge key={code} text={badgeLabels[code] ?? code} />
            ))}
          </View>
        ) : null}
        <Button
          label="Convidar para correr"
          onPress={() => { router.push({ pathname: '/corra/invites/new', params: { recipientId: person.userId, name: person.firstName } }); }}
        />
        <Card flush>
          <ListRow
            title="Denunciar"
            leading={<Flag size={sizes.iconMd} color={colors.ink} strokeWidth={sizes.iconStroke} />}
            divider
            onPress={() => { setReporting(true); }}
          />
          <ListRow
            title="Bloquear"
            tone="danger"
            leading={<Ban size={sizes.iconMd} color={colors.danger} strokeWidth={sizes.iconStroke} />}
            onPress={() => void block()}
          />
        </Card>
      </>
    );
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Perfil" fallbackHref="/corra" />
      <View style={styles.body}>{renderBody()}</View>
      <ReportSheet target={reporting && person ? { targetUserId: person.userId } : null} onClose={() => { setReporting(false); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: spacing.md,
  },
  header: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'center',
  },
});
