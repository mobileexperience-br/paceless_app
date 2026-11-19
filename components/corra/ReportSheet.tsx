import { useState, type ReactElement } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { InlineError } from '@/components/InlineError';
import { Input } from '@/components/Input';
import { ListRow } from '@/components/ListRow';
import { Text } from '@/components/Text';
import { reportReasonLabels } from '@/lib/corraCopy';
import type { ReportInput } from '@/lib/corraApi';
import { useCorraReport } from '@/hooks/useCorraReport';
import { useDialog } from '@/hooks/useDialog';
import { createStyles, layout, radius, sizes } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ReportReason } from '@/types/corra';

type ReportTarget = Omit<ReportInput, 'reason' | 'details'>;

interface ReportSheetProps {
  target: ReportTarget | null;
  onClose: () => void;
}

const reasons = Object.keys(reportReasonLabels) as ReportReason[];

export function ReportSheet({ target, onClose }: ReportSheetProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dialog = useDialog();
  const { busy, submit } = useCorraReport();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);

  const close = (): void => {
    setReason(null);
    setDetails('');
    setError(null);
    onClose();
  };

  const send = async (): Promise<void> => {
    if (!target || !reason) return;
    const trimmed = details.trim();
    const failure = await submit(trimmed ? { ...target, reason, details: trimmed } : { ...target, reason });
    if (failure) {
      setError(failure);
      return;
    }
    close();
    await dialog.alert({
      title: 'Denúncia enviada',
      message: 'Nossa equipe revisa em até 24 horas. Em caso de perigo, ligue 190.',
    });
  };

  return (
    <Modal visible={target !== null} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Fechar denúncia" />
      <View style={styles.sheet}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="title3" header>
            Denunciar
          </Text>
          <Text variant="caption" color={colors.textSecondary}>
            A pessoa não fica sabendo quem denunciou.
          </Text>
          <Card flush>
            {reasons.map((item, index) => (
              <ListRow
                key={item}
                title={reportReasonLabels[item]}
                divider={index < reasons.length - 1}
                accessibilityRole="radio"
                accessibilityState={{ selected: item === reason }}
                onPress={() => {
                  setReason(item);
                }}
                trailing={item === reason ? <Check size={sizes.iconLg} color={colors.primary} strokeWidth={sizes.iconStroke} /> : null}
              />
            ))}
          </Card>
          <Input
            label="Detalhes (opcional)"
            value={details}
            onChangeText={setDetails}
            maxLength={500}
            multiline
          />
          <InlineError message={error} />
          <Button label={busy ? 'Enviando...' : 'Enviar denúncia'} disabled={!reason || busy} onPress={() => void send()} />
          <Button label="Cancelar" variant="text" onPress={close} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    scrim: {
      flex: 1,
      backgroundColor: colors.scrim,
    },
    sheet: {
      maxHeight: '85%',
      backgroundColor: colors.background,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
    },
    content: {
      padding: layout.screenPadding,
      gap: layout.cardGap,
      paddingBottom: layout.screenBottom,
    },
  }),
);
