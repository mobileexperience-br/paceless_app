import { useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Button, Input, Screen, ScreenTitle, Text } from '@/components';
import { InlineError } from '@/components/InlineError';
import type { InputRef } from '@/components/Input';
import { useSession } from '@/hooks/useSession';
import { validateNewPassword } from '@/hooks/validateAuth';
import { useTheme } from '@/hooks/useTheme';
import { layout, spacing } from '@/theme';

export default function NewPasswordScreen(): ReactElement | null {
  const { colors } = useTheme();
  const router = useRouter();
  const { session, updatePassword, finishRecovery } = useSession();
  const confirmRef = useRef<InputRef>(null);
  const submittingRef = useRef(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (session === null) return <Redirect href="/welcome" />;

  const submit = async (): Promise<void> => {
    if (submittingRef.current) return;
    const invalid = validateNewPassword(password, confirmation);
    if (invalid) {
      setError(invalid);
      return;
    }
    submittingRef.current = true;
    setError(null);
    setSubmitting(true);
    const result = await updatePassword(password);
    submittingRef.current = false;
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    finishRecovery();
    router.replace('/(app)');
  };

  return (
    <Screen flush scroll>
      <ScreenTitle title="Criar nova senha" />
      <View style={styles.body}>
        <Text variant="caption" color={colors.textSecondary}>
          Escolha uma senha para entrar no Paceless a partir de agora.
        </Text>
        <View style={styles.form}>
          <Input
            label="Nova senha"
            helper="Mínimo de 6 caracteres"
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            submitBehavior="submit"
            secure
            error={error !== null}
            value={password}
            onChangeText={(value: string) => {
              setPassword(value);
              setError(null);
            }}
            onSubmitEditing={() => { confirmRef.current?.focus(); }}
          />
          <Input
            label="Confirmar nova senha"
            inputRef={confirmRef}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            secure
            error={error !== null}
            value={confirmation}
            onChangeText={(value: string) => {
              setConfirmation(value);
              setError(null);
            }}
            onSubmitEditing={() => { void submit(); }}
          />
        </View>
        <InlineError message={error} />
        <Button
          label={submitting ? 'Salvando...' : 'Salvar senha'}
          disabled={submitting}
          onPress={() => { void submit(); }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    gap: spacing.xxl,
  },
  form: {
    gap: spacing.md,
  },
});
