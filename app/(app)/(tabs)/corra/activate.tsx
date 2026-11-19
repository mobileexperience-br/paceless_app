import { useState, type ReactElement } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Button, Card, InlineError, Input, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { LegalLink } from '@/components/LegalLink';
import { ConsentRow } from '@/components/corra/ConsentRow';
import { ProfilePreview } from '@/components/corra/ProfilePreview';
import { cityLabel } from '@/lib/corraCity';
import { CORRA_NAME, conductSummary } from '@/lib/corraCopy';
import { maskBirthDate } from '@/lib/personalData';
import { useCorraActivation } from '@/hooks/useCorraActivation';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function ActivateScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const activation = useCorraActivation();
  const [consent, setConsent] = useState(false);
  const [conduct, setConduct] = useState(false);
  const [showPhoto, setShowPhoto] = useState(true);
  const [birthDate, setBirthDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ready = consent && conduct && activation.city !== null && (!activation.needsBirthDate || birthDate.length === 10);

  const submit = async (): Promise<void> => {
    const failure = await activation.activate({ showPhoto, birthDate });
    if (failure) {
      setError(failure);
      return;
    }
    router.replace('/corra');
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Ativar perfil" fallbackHref="/corra" />
      <View style={styles.body}>
        <Text variant="title2" header>
          {`Corra com gente na mesma fase`}
        </Text>
        <Text variant="body" color={colors.textSecondary}>
          {`No ${CORRA_NAME} você encontra eventos e pessoas da sua cidade, agrupados pela fase do plano, nunca por pace.`}
        </Text>
        <Card style={styles.group}>
          {conductSummary.map((line) => (
            <Text key={line} variant="caption">
              {`• ${line}`}
            </Text>
          ))}
          <LegalLink label="Ler a política de conduta" onPress={() => { router.push('/legal/corra-conduct'); }} />
        </Card>
        <Card flush>
          <ListRow
            title="Cidade"
            value={activation.city ? cityLabel(activation.city) : 'Escolher'}
            leading={<MapPin size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
            showChevron
            divider
            onPress={() => { router.push({ pathname: '/corra/city', params: { purpose: 'activate' } }); }}
          />
          <ListRow
            title="Mostrar minha foto"
            trailing={
              <Switch
                value={showPhoto}
                onValueChange={setShowPhoto}
                trackColor={{ true: colors.primary, false: colors.track }}
                thumbColor={colors.white}
                accessibilityLabel="Mostrar minha foto no perfil público"
              />
            }
          />
        </Card>
        {activation.needsBirthDate ? (
          <Input
            label="Data de nascimento"
            helper="Necessária para confirmar que você tem 18 anos ou mais."
            placeholder="DD/MM/AAAA"
            keyboardType="number-pad"
            value={birthDate}
            onChangeText={(value) => { setBirthDate(maskBirthDate(value)); }}
          />
        ) : null}
        <ProfilePreview
          firstName={activation.firstName}
          avatarUrl={showPhoto ? activation.avatarUrl : null}
          phase={activation.phase}
          planWeek={activation.planWeek}
          cityName={activation.city ? cityLabel(activation.city) : null}
        />
        <View style={styles.group}>
          <ConsentRow
            checked={consent}
            onToggle={() => { setConsent((value) => !value); }}
            label={`Autorizo o uso do meu primeiro nome, foto, fase do plano e cidade para o ${CORRA_NAME}, conforme a Política de privacidade.`}
          />
          <ConsentRow
            checked={conduct}
            onToggle={() => { setConduct((value) => !value); }}
            label="Li e aceito a política de conduta e os Termos de uso."
          />
        </View>
        <InlineError message={error} />
        <Button
          label={activation.busy ? 'Ativando...' : 'Ativar perfil'}
          disabled={!ready || activation.busy}
          onPress={() => void submit()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: layout.cardGap,
  },
  group: {
    gap: spacing.sm,
  },
});
