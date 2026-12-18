import { useState, type ReactElement } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { MapPin, Plane, Settings, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Button, EmptyState, IconBadge, Screen, ScreenTitle, SegmentedTabs, Text } from '@/components';
import { EventsSection } from '@/components/corra/EventsSection';
import { InvitesSection } from '@/components/corra/InvitesSection';
import { PeopleSection } from '@/components/corra/PeopleSection';
import { MIN_TOUCH_TARGET } from '@/components/touch';
import { cityLabel } from '@/lib/corraCity';
import { CORRA_NAME } from '@/lib/corraCopy';
import { useCorraProfile } from '@/hooks/useCorraProfile';
import { usePremium } from '@/hooks/usePremium';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

const segments = ['Eventos', 'Pessoas', 'Convites'] as const;

export default function CorraHomeScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile, city, userId, loading, error, reload } = useCorraProfile();
  const { isPremium } = usePremium();
  const [segment, setSegment] = useState<string>(segments[0]);
  const icon = { size: sizes.iconMd, color: colors.ink, strokeWidth: sizes.iconStroke };

  const renderBody = (): ReactElement => {
    if (loading && !profile) {
      return <ActivityIndicator color={colors.primaryDeep} style={styles.loader} accessibilityLabel="Carregando" />;
    }
    if (error && !profile) {
      return <EmptyState title="Não foi possível carregar" description={error} action={<Button label="Tentar novamente" variant="secondary" onPress={() => void reload()} />} />;
    }
    if (!profile || !userId) {
      return (
        <EmptyState
          icon={
            <IconBadge>
              <ShieldCheck size={sizes.iconLg} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
            </IconBadge>
          }
          title="Corra com gente da sua fase"
          description="Eventos em grupo e convites para correr junto, com segurança. Só para maiores de 18 anos."
          action={<Button label="Ativar perfil" onPress={() => { router.push('/corra/activate'); }} />}
        />
      );
    }
    if (profile.status !== 'active') {
      const paused = profile.status === 'paused';
      return (
        <EmptyState
          title={paused ? 'Seu perfil está pausado' : 'Seu perfil está suspenso'}
          description={paused ? 'Reative nas configurações para voltar a ver eventos e pessoas.' : 'Veja o status e peça revisão nas configurações.'}
          action={<Button label="Abrir configurações" variant="secondary" onPress={() => { router.push('/corra/settings'); }} />}
        />
      );
    }
    return (
      <View style={styles.content}>
        <View style={styles.cityRow}>
          <Pressable
            style={styles.city}
            accessibilityRole="button"
            accessibilityLabel={`Cidade atual: ${city ? cityLabel(city) : 'não definida'}. Trocar cidade`}
            onPress={() => { router.push({ pathname: '/corra/city', params: { purpose: 'profile' } }); }}
          >
            <MapPin {...icon} />
            <Text variant="bodyStrong">{city ? cityLabel(city) : 'Escolher cidade'}</Text>
          </Pressable>
          <Pressable style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Modo viagem" onPress={() => { router.push('/corra/travel'); }}>
            <Plane {...icon} />
          </Pressable>
          <Pressable style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Configurações do Corra Junto" onPress={() => { router.push('/corra/settings'); }}>
            <Settings {...icon} />
          </Pressable>
        </View>
        <SegmentedTabs items={segments} value={segment} onChange={setSegment} />
        {segment === 'Eventos' ? <EventsSection cityId={profile.cityId} premium={isPremium} /> : null}
        {segment === 'Pessoas' ? <PeopleSection cityId={profile.cityId} /> : null}
        {segment === 'Convites' ? <InvitesSection userId={userId} /> : null}
      </View>
    );
  };

  return (
    <Screen scroll flush edges={['top', 'left', 'right']}>
      <ScreenTitle title={CORRA_NAME} />
      <View style={styles.body}>{renderBody()}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: layout.cardGap,
  },
  content: {
    gap: spacing.md,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  city: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
  },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
