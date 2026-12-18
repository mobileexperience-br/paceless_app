import { useState, type ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, InlineError, Input, Text } from '@/components';
import { usePhoneVerification } from '@/hooks/usePhoneVerification';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface PhoneVerifyCardProps {
  onVerified: () => void;
}

export function PhoneVerifyCard({ onVerified }: PhoneVerifyCardProps): ReactElement {
  const { colors } = useTheme();
  const { step, busy, error, sendCode, confirm } = usePhoneVerification();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');

  if (step === 'done') {
    return (
      <Card>
        <Text variant="bodyStrong">Telefone confirmado</Text>
      </Card>
    );
  }
  return (
    <Card style={styles.card}>
      <Text variant="bodyStrong">Confirme seu telefone</Text>
      <Text variant="caption" color={colors.textSecondary}>
        Necessário para criar eventos. O número nunca aparece para outras pessoas.
      </Text>
      {step === 'phone' ? (
        <Input label="Celular" placeholder="(11) 98765-4321" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      ) : (
        <Input label="Código recebido por SMS" keyboardType="number-pad" value={code} onChangeText={setCode} maxLength={8} />
      )}
      <InlineError message={error} />
      <Button
        label={step === 'phone' ? 'Enviar código' : 'Confirmar'}
        variant="secondary"
        disabled={busy}
        onPress={() => {
          if (step === 'phone') {
            void sendCode(phone);
            return;
          }
          void confirm(code).then((ok) => {
            if (ok) onVerified();
          });
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
});
