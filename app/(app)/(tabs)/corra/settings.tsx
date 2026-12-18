import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, InlineError, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { PhoneVerifyCard } from '@/components/corra/PhoneVerifyCard';
import { StandingCard } from '@/components/corra/StandingCard';
import { SwitchRow } from '@/components/corra/SwitchRow';
import { deleteMyCorraData } from '@/lib/corraAccountQueries';
import { updateCorraProfile } from '@/lib/corraQueries';
import { messageOf } from '@/hooks/useCorraLoad';
import { useCorraBlocks } from '@/hooks/useCorraBlocks';
import { useCorraProfile } from '@/hooks/useCorraProfile';
import { useCorraPushPrefs } from '@/hooks/useCorraPushPrefs';
import { useIsCorraModerator } from '@/hooks/useCorraModeration';
import { useDialog } from '@/hooks/useDialog';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function CorraSettingsScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const dialog = useDialog();
  const { profile, userId, error, reload } = useCorraProfile();
  const push = useCorraPushPrefs(userId);
  const blocks = useCorraBlocks(profile !== null);
  const moderator = useIsCorraModerator();

  const update = async (changes: Parameters<typeof updateCorraProfile>[1]): Promise<void> => {
    if (!userId) return;
    try {
      await updateCorraProfile(userId, changes);
      await reload();
    } catch (caught) {
      await dialog.alert({ title: 'Não foi possível salvar', message: messageOf(caught) });
    }
  };

  const removeAll = async (): Promise<void> => {
    const ok = await dialog.confirm({
      title: 'Apagar dados do Corra Junto?',
      message: 'Perfil, eventos, convites, mensagens, viagens e bloqueios serão apagados. Sua conta Paceless continua.',
      confirmLabel: 'Apagar',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteMyCorraData();
      router.replace('/corra');
    } catch (caught) {
      await dialog.alert({ title: 'Não foi possível apagar', message: messageOf(caught) });
    }
  };

  const active = profile?.status === 'active';
  const paused = profile?.status === 'paused';
  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Configurações" fallbackHref="/corra" />
      <View style={styles.body}>
        <InlineError message={error ?? push.error} />
        <StandingCard />
        {profile && !profile.verifiedPhone ? <PhoneVerifyCard onVerified={() => void reload()} /> : null}
        <Text variant="captionStrong">Visibilidade</Text>
        <Card flush>
          <SwitchRow
            title="Mostrar minha foto"
            value={profile?.showPhoto ?? true}
            disabled={!profile}
            onChange={(value) => void update({ show_photo: value })}
          />
        </Card>
        <Text variant="captionStrong">Notificações</Text>
        <Card flush>
          <SwitchRow title="Eventos e convites" value={push.prefs.corra_event_updates} divider onChange={(value) => void push.toggle('corra_event_updates', value)} />
          <SwitchRow title="Mensagens" value={push.prefs.corra_messages} divider onChange={(value) => void push.toggle('corra_messages', value)} />
          <SwitchRow title="Lembretes e check-in" value={push.prefs.corra_reminders} onChange={(value) => void push.toggle('corra_reminders', value)} />
        </Card>
        <Text variant="captionStrong">Bloqueados</Text>
        <Card flush>
          {blocks.data.length === 0 ? (
            <ListRow title="Ninguém bloqueado" />
          ) : (
            blocks.data.map((person, index) => (
              <ListRow
                key={person.userId}
                title={person.firstName || 'Pessoa bloqueada'}
                value="Desbloquear"
                divider={index < blocks.data.length - 1}
                accessibilityLabel={`Desbloquear ${person.firstName}`}
                onPress={() => void blocks.unblock(person.userId)}
              />
            ))
          )}
        </Card>
        {active || paused ? (
          <Button
            label={active ? 'Pausar perfil' : 'Reativar perfil'}
            variant="secondary"
            onPress={() => void update({ status: active ? 'paused' : 'active' })}
          />
        ) : null}
        <Text variant="caption" color={colors.textSecondary}>
          Perfil pausado não aparece para ninguém e não recebe convites.
        </Text>
        {moderator ? <Button label="Painel de moderação" variant="secondary" onPress={() => { router.push('/corra/moderation'); }} /> : null}
        <Button label="Apagar todos os dados do Corra Junto" variant="danger" onPress={() => void removeAll()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: spacing.md,
  },
});
