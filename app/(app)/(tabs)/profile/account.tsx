import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Lock, Trash2, UserRound } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { AvatarEditor } from '@/components/profile/AvatarEditor';
import { CpfField } from '@/components/profile/CpfField';
import { NameField } from '@/components/profile/NameField';
import { PersonalDataCard } from '@/components/profile/PersonalDataCard';
import { ProfileLoadError } from '@/components/profile/ProfileLoadError';
import { useDeleteAccount } from '@/hooks/useDeleteAccount';
import { useAccountEditor } from '@/hooks/useAccountEditor';
import { useDialog } from '@/hooks/useDialog';
import { useEditorReveal } from '@/hooks/useEditorReveal';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { useProfile, type ProfileRefresh } from '@/hooks/useProfile';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

const offlineRetryMessage = 'Sem conexão. Tente novamente quando estiver online.';

export default function AccountScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { confirm, alert } = useDialog();
  const { name, email, profile, cached, loading, failed, offline, refreshing, refresh } = useProfile();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { deleting, deleteAccount } = useDeleteAccount();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryResult, setRetryResult] = useState<ProfileRefresh | null>(null);
  const { openEditor, openEditorKind, closeEditor, reportDirty, reportSaving } = useAccountEditor();
  const cpfRegistered = (profile?.cpf ?? null) !== null;
  const keyboardHeight = useKeyboardHeight();
  const keyboardPadding = { paddingBottom: keyboardHeight + layout.screenBottom };
  const [offlineNotice, setOfflineNotice] = useState<boolean>(false);
  const empty = name === null && email === null;
  const profileFailed = profile === null && failed;
  const { onScroll, revealEditor } = useEditorReveal(scrollRef);

  useEffect(() => {
    if (cpfRegistered) closeEditor('cpf');
  }, [cpfRegistered, closeEditor]);

  const showOfflineNotice = useCallback((): void => {
    setOfflineNotice(true);
  }, []);

  useFocusEffect(
    useCallback((): void => {
      if (cached || profileFailed) void refresh();
    }, [cached, profileFailed, refresh]),
  );

  const retryLoad = (): void => {
    void refresh().then(setRetryResult);
  };

  const runDeletion = (): void => {
    setErrorMessage(null);
    void deleteAccount().then(({ error }) => {
      if (error) {
        setErrorMessage(error);
        return;
      }
      router.replace('/welcome');
    });
  };

  const confirmDeletion = (): void => {
    void confirm({
      title: 'Excluir conta',
      message:
        'Esta ação é permanente. Sua conta e todos os seus dados serão apagados e não poderão ser recuperados. Uma assinatura ativa não é cancelada ao excluir a conta: cancele-a nos ajustes de assinaturas da App Store ou do Google Play.',
      confirmLabel: 'Excluir',
      cancelLabel: 'Cancelar',
      destructive: true,
      icon: <Trash2 size={sizes.iconMd} color={colors.danger} strokeWidth={sizes.iconStroke} />,
    }).then((confirmed) => {
      if (confirmed) runDeletion();
    });
  };

  return (
    <Screen
      scroll
      flush
      edges={['top', 'left', 'right']}
      scrollRef={scrollRef}
      onScroll={onScroll}
      keyboardOffset={insets.top + spacing.xl}
      style={keyboardPadding}
    >
      <ScreenHeader showBack title="Minha conta" />
      <View style={styles.body}>
        {empty ? (
          <EmptyState
            icon={<UserRound size={sizes.iconXl} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
            title="Dados indisponíveis"
            description="Não encontramos informações da sua conta."
          />
        ) : (
          <>
          <AvatarEditor />
          <Card flush>
            <NameField
              name={name}
              editing={openEditor === 'name'}
              onStart={() => {
                openEditorKind('name');
              }}
              onClose={() => {
                closeEditor('name');
              }}
              onDirtyChange={reportDirty('name')}
              onSavingChange={reportSaving}
            />
            <ListRow
              title="E-mail"
              subtitle={email ?? 'Não informado'}
              divider
              accessibilityHint="Não pode ser alterado"
              onPress={() => {
                void alert({ title: 'O e-mail não pode ser alterado aqui.' });
              }}
              trailing={<Lock size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
            />
            {loading && profile === null ? (
              <ListRow title="Carregando seus dados" loading divider />
            ) : null}
            {profileFailed ? (
              <ProfileLoadError
                refreshing={refreshing}
                offline={retryResult === 'offline' || offline}
                onRetry={retryLoad}
              />
            ) : null}
            <CpfField
              editing={openEditor === 'cpf'}
              onOpen={() => {
                openEditorKind('cpf');
              }}
              onClose={() => {
                closeEditor('cpf');
              }}
              onRevealEditor={revealEditor}
              onOfflineTap={showOfflineNotice}
              onDirtyChange={reportDirty('cpf')}
              onSavingChange={reportSaving}
            />
            <PersonalDataCard
              editing={openEditor === 'personal'}
              onOpen={() => {
                openEditorKind('personal');
              }}
              onClose={() => {
                closeEditor('personal');
              }}
              onRevealEditor={revealEditor}
              onOfflineTap={showOfflineNotice}
              onDirtyChange={reportDirty('personal')}
              onSavingChange={reportSaving}
            />
            {cached && (offline || offlineNotice) ? (
              <ProfileLoadError
                refreshing={refreshing}
                offline
                message={offlineRetryMessage}
                onRetry={() => {
                  void refresh();
                }}
              />
            ) : null}
          </Card>
          </>
        )}
        {errorMessage ? (
          <Text variant="caption" color={colors.danger} center>
            {errorMessage}
          </Text>
        ) : null}
        <Button
          variant="danger"
          label={deleting ? 'Excluindo...' : 'Excluir conta'}
          disabled={deleting}
          icon={<Trash2 size={sizes.iconMd} color={colors.danger} strokeWidth={sizes.iconStroke} />}
          onPress={confirmDeletion}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    gap: layout.cardGap,
  },
});
