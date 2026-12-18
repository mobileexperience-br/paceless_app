import { useCallback, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { LogOut } from 'lucide-react-native';
import { useManageSubscription } from '@/hooks/useManageSubscription';
import { signOutMessage, unsyncedCountAfterFlush } from '@/lib/pendingActivityData';
import { useProfile } from '@/hooks/useProfile';
import { useDialog } from '@/hooks/useDialog';
import { useSession } from '@/hooks/useSession';
import { Avatar, Card, ListRow, Screen, ScreenTitle, Text } from '@/components';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { useSecretTap } from '@/hooks/useSecretTap';
import { BuildInfoModal } from '@/components/buildInfo/BuildInfoModal';

interface MenuItem {
  label: string;
  href: Href;
}

const menu: MenuItem[] = [
  { label: 'Minha conta', href: '/profile/account' },
  { label: 'Preferências', href: '/profile/preferences' },
  { label: 'Privacidade', href: '/profile/privacy-settings' },
  { label: 'Dispositivos e relógios', href: '/profile/devices' },
  { label: 'Notificações', href: '/profile/notifications' },
  { label: 'Ajuda e suporte', href: '/profile/help' },
];

export default function ProfileScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { signOut } = useSession();
  const { confirm } = useDialog();
  const { name, avatarUrl } = useProfile();
  const { isPremium, error, manage } = useManageSubscription();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [checking, setChecking] = useState(false);
  const [managing, setManaging] = useState(false);
  const [infoVisible, setInfoVisible] = useState(false);
  const openInfo = useCallback(() => {
    setInfoVisible(true);
  }, []);
  const onVersionTap = useSecretTap(openInfo);

  const runSignOut = (): void => {
    setSignOutError(null);
    setSigningOut(true);
    void signOut().then((result) => {
      setSigningOut(false);
      if (result.error) {
        setSignOutError(result.error);
        return;
      }
      router.replace('/(pre-auth)/welcome');
    });
  };

  const confirmSignOut = (): void => {
    if (checking || signingOut) return;
    setChecking(true);
    void unsyncedCountAfterFlush()
      .then((pending) =>
        confirm({
          title: 'Sair da conta?',
          message: signOutMessage(pending),
          confirmLabel: 'Sair',
          cancelLabel: 'Cancelar',
          destructive: true,
          cancelPrimary: true,
          icon: <LogOut size={sizes.iconMd} color={colors.danger} strokeWidth={sizes.iconStroke} />,
        }),
      )
      .then((confirmed) => {
        setChecking(false);
        if (confirmed) runSignOut();
      })
      .catch(() => {
        setChecking(false);
      });
  };

  const openSubscription = (): void => {
    setManaging(true);
    void manage().finally(() => {
      setManaging(false);
    });
  };

  return (
    <Screen scroll flush>
      <ScreenTitle title="Perfil" />
      <View style={styles.body}>
        <Card flush>
          <ListRow
            title={name ?? 'Sua conta'}
            subtitle="Ver e editar seus dados"
            leading={
              <Avatar uri={avatarUrl} size={sizes.avatar} />
            }
            showChevron
            onPress={(): void => {
              router.push('/profile/account');
            }}
          />
        </Card>

        <Card flush>
          {menu.map((item) => (
            <ListRow
              key={item.label}
              title={item.label}
              showChevron
              divider
              onPress={(): void => {
                router.push(item.href);
              }}
            />
          ))}
          {isPremium ? (
            <ListRow
              title="Gerenciar assinatura"
              external
              loading={managing}
              divider
              onPress={openSubscription}
            />
          ) : null}
          <ListRow
            title={signingOut ? 'Saindo...' : 'Sair'}
            tone="danger"
            loading={checking || signingOut}
            onPress={confirmSignOut}
          />
        </Card>
        {error ?? signOutError ? (
          <Text variant="caption" color={colors.danger}>
            {error ?? signOutError}
          </Text>
        ) : null}
        <Pressable onPress={onVersionTap} style={styles.version} accessibilityRole="text">
          <Text variant="label" color={colors.textSecondary} center>
            {`Versão ${Constants.expoConfig?.version ?? '—'}`}
          </Text>
        </Pressable>
      </View>
      <BuildInfoModal
        visible={infoVisible}
        onClose={(): void => {
          setInfoVisible(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    gap: layout.cardGap,
  },
  version: {
    paddingVertical: spacing.md,
  },
});
