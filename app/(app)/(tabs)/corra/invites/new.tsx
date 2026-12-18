import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, InlineError, Input, Screen, ScreenHeader, Text } from '@/components';
import { sendInvite } from '@/lib/corraApi';
import { maskDate, maskTime, startsAtFrom } from '@/lib/corraEventDraft';
import { messageOf } from '@/hooks/useCorraLoad';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

const hourMs = 3_600_000;

export default function NewInviteScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ recipientId?: string; name?: string }>();
  const recipientId = typeof params.recipientId === 'string' ? params.recipientId : '';
  const name = typeof params.name === 'string' ? params.name : '';
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (): Promise<void> => {
    const startsAt = startsAtFrom(date, time);
    const delta = startsAt ? startsAt.getTime() - Date.now() : 0;
    if (!startsAt || delta < 2 * hourMs || delta > 14 * 24 * hourMs) {
      setError('Escolha um horário entre 2 horas e 14 dias a partir de agora.');
      return;
    }
    if (place.trim().length < 3) {
      setError('Informe um local público para o encontro.');
      return;
    }
    setBusy(true);
    try {
      const inviteId = await sendInvite(recipientId, startsAt.toISOString(), place.trim(), note);
      router.replace(`/corra/invites/${inviteId}`);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Novo convite" fallbackHref="/corra" />
      <View style={styles.body}>
        <Text variant="title3" header>
          {name ? `Correr com ${name}` : 'Convidar para correr'}
        </Text>
        <Text variant="caption" color={colors.textSecondary}>
          Escolha um lugar público e movimentado. No plano gratuito, você envia 1 convite por semana.
        </Text>
        <View style={styles.row}>
          <Input style={styles.half} label="Data" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={date} onChangeText={(value) => { setDate(maskDate(value)); }} />
          <Input style={styles.half} label="Horário" placeholder="HH:MM" keyboardType="number-pad" value={time} onChangeText={(value) => { setTime(maskTime(value)); }} />
        </View>
        <Input label="Local público" value={place} maxLength={140} onChangeText={setPlace} />
        <Input label="Mensagem curta (opcional)" value={note} maxLength={200} onChangeText={setNote} multiline />
        <InlineError message={error} />
        <Button label={busy ? 'Enviando...' : 'Enviar convite'} disabled={busy || !recipientId} onPress={() => void submit()} />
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
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
});
