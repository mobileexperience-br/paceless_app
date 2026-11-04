import { useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Input, Screen, ScreenHeader, SignInOverlay, SocialButton, Text } from '@/components';
import { FooterLink } from '@/components/FooterLink';
import { InlineError } from '@/components/InlineError';
import type { InputRef } from '@/components/Input';
import { LegalNotice } from '@/components/LegalNotice';
import { useSession } from '@/hooks/useSession';
import { appVersion, track } from '@/lib/analytics';
import { useSocialSignIn } from '@/hooks/useSocialSignIn';
import { validateSignUp, type SignUpField, type SignUpFieldError } from '@/hooks/validateAuth';
import { createStyles, layout, sizes, spacing, typography } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
export default function SignUpScreen(): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; email?: string }>();
  const { signUp } = useSession();
  const emailRef = useRef<InputRef>(null);
  const passwordRef = useRef<InputRef>(null);
  const [name, setName] = useState(params.name ?? '');
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<SignUpFieldError | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const social = useSocialSignIn();

  const clearFieldError = (field: SignUpField): void => {
    setFieldError((current) => (current?.field === field ? null : current));
    setServerError(null);
  };

  const submit = async (): Promise<void> => {
    if (submittingRef.current) return;
    const invalid = validateSignUp(name, email, password);
    if (invalid) {
      setFieldError(invalid);
      setServerError(null);
      return;
    }
    submittingRef.current = true;
    setFieldError(null);
    setServerError(null);
    setSubmitting(true);
    const result = await signUp(name.trim(), email.trim(), password);
    submittingRef.current = false;
    setSubmitting(false);
    if (result.error) {
      setServerError(result.error);
      return;
    }
    track('signup_completed', { method: 'email', app_version: appVersion() });
    if (result.needsConfirmation) {
      router.replace({
        pathname: '/verify-email',
        params: { email: email.trim(), name: name.trim() },
      });
      return;
    }
    router.replace('/(app)');
  };

  return (
    <Screen flush scroll>
      <ScreenHeader showBack />

      <View style={styles.body}>
        <View style={styles.intro}>
          <Text variant="title1">Vamos criar sua conta</Text>
          <Text variant="caption" color={colors.textSecondary}>
            Leva menos de um minuto.
          </Text>
        </View>

        <View style={styles.form}>
          <Input
            label="Nome completo"
            error={fieldError?.field === 'name'}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            maxLength={60}
            returnKeyType="next"
            submitBehavior="submit"
            value={name}
            onChangeText={(value: string) => { setName(value); clearFieldError('name'); }}
            onSubmitEditing={() => { emailRef.current?.focus(); }}
          />
          <Input
            label="E-mail"
            error={fieldError?.field === 'email'}
            inputRef={emailRef}
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            value={email}
            onChangeText={(value: string) => { setEmail(value); clearFieldError('email'); }}
            onSubmitEditing={() => { passwordRef.current?.focus(); }}
          />
          <Input
            label="Senha"
            error={fieldError?.field === 'password'}
            helper="Mínimo de 6 caracteres"
            inputRef={passwordRef}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            secure
            value={password}
            onChangeText={(value: string) => { setPassword(value); clearFieldError('password'); }}
            onSubmitEditing={() => { void submit(); }}
          />
        </View>

        <View style={styles.errorSlot}>
          <InlineError message={fieldError?.message ?? serverError} />
        </View>

        <Button
          label={submitting ? 'Criando conta...' : 'Criar conta'}
          disabled={submitting || social.busy}
          onPress={() => { void submit(); }}
        />

        <LegalNotice />

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text variant="caption" color={colors.textSecondary}>
            ou
          </Text>
          <View style={styles.line} />
        </View>

        <View style={styles.social}>
          {social.appleSupported ? (
            <SocialButton
              provider="apple"
              disabled={social.busy}
              pending={social.provider === 'apple'}
              onPress={() => { setServerError(null); void social.signInWithApple(); }}
            />
          ) : null}
          <SocialButton
            provider="google"
            disabled={social.busy}
            pending={social.provider === 'google'}
            onPress={() => { setServerError(null); void social.signInWithGoogle(); }}
          />
        </View>

        <FooterLink
          prompt="Já tem uma conta?"
          action="Entrar"
          disabled={social.busy}
          onPress={() => { router.push('/login'); }}
        />
      </View>
      <SignInOverlay visible={social.phase === 'exchanging'} />
    </Screen>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    body: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.lg,
      gap: spacing.xxl,
    },
    intro: {
      gap: spacing.xs,
    },
    form: {
      gap: spacing.md,
    },
    errorSlot: { minHeight: typography.caption.lineHeight },
    divider: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    line: {
      flex: 1,
      height: sizes.hairline,
      backgroundColor: colors.border,
    },
    social: {
      gap: spacing.md,
    },
  }),
);
