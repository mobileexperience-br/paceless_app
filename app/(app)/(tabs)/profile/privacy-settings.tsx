import { useState, type ReactElement } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { Card, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { useClarityConsent } from '@/hooks/useClarityConsent';
import { useTheme } from '@/hooks/useTheme';
import { layout, sizes, spacing } from '@/theme';

const description =
  'Registra de forma anônima como você usa o app (telas e toques) com o Microsoft Clarity, para encontrarmos e corrigirmos problemas. Senhas, dados de saúde, localização, foto e dados da conta não são registrados.';

export default function PrivacySettingsScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { consent, loaded, setEnabled } = useClarityConsent();
  const [saving, setSaving] = useState(false);
  const enabled = consent.status === 'granted';

  const toggle = (value: boolean): void => {
    setSaving(true);
    void setEnabled(value).finally(() => {
      setSaving(false);
    });
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Privacidade" />
      <View style={styles.body}>
        <Card>
          <View style={styles.header}>
            <ShieldCheck size={sizes.iconMd} color={colors.primary} strokeWidth={sizes.iconStroke} />
            <Text variant="bodyStrong">Análise de uso</Text>
          </View>
          <Text variant="caption" color={colors.textSecondary}>
            {description}
          </Text>
        </Card>
        <Card flush>
          <ListRow
            title="Compartilhar dados de uso"
            subtitle={enabled ? 'Ativado' : 'Desativado'}
            divider
            trailing={
              <Switch
                value={enabled}
                disabled={!loaded || saving}
                onValueChange={toggle}
                trackColor={{ false: colors.track, true: colors.primary }}
                thumbColor={colors.white}
                ios_backgroundColor={colors.track}
                accessibilityLabel="Compartilhar dados de uso"
              />
            }
          />
          <ListRow
            title="Ler política de privacidade"
            showChevron
            onPress={(): void => {
              router.push('/profile/privacy');
            }}
          />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    gap: layout.cardGap,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
});
