import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Lock, Pencil, ShieldAlert } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { InlineError } from '@/components/InlineError';
import { Input } from '@/components/Input';
import { ListRow } from '@/components/ListRow';
import { useDialog } from '@/hooks/useDialog';
import { useProfile } from '@/hooks/useProfile';
import { useRevealOnKeyboard } from '@/hooks/useRevealOnKeyboard';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { useUpdatePersonalData } from '@/hooks/useUpdatePersonalData';
import { cachedFieldLabel } from '@/lib/cachedFieldLabel';
import { isValidCpf, maskCpf, onlyDigits } from '@/lib/personalData';
import { createStyles, layout, sizes, spacing } from '@/theme';

const minTouchTarget = 44;
const lockedNotice = 'O CPF já foi informado e não pode ser alterado.';

interface CpfFieldProps {
  onRevealEditor: () => void;
}

export function CpfField({ onRevealEditor }: CpfFieldProps): ReactElement | null {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { confirm, alert } = useDialog();
  const { profile, cached, loading, offline } = useProfile();
  const { saving, error, saveCpf, setError } = useUpdatePersonalData();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  useRevealOnKeyboard(editing, onRevealEditor);

  if (!profile) return null;

  if (profile.cpf !== null) {
    return (
      <ListRow
        title="CPF"
        subtitle={maskCpf(profile.cpf)}
        divider
        accessibilityHint="Não pode ser alterado"
        onPress={() => {
          void alert({ title: lockedNotice });
        }}
        trailing={<Lock size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
      />
    );
  }

  if (cached) {
    return (
      <ListRow title="CPF" subtitle={cachedFieldLabel(loading, offline)} divider />
    );
  }

  const start = (): void => {
    setError(null);
    setInvalid(null);
    setDraft('');
    setEditing(true);
  };

  const submit = (): void => {
    if (pending || saving) return;
    const digits = onlyDigits(draft);
    if (!isValidCpf(digits)) {
      setInvalid('Informe um CPF válido.');
      return;
    }
    setInvalid(null);
    setPending(true);
    void confirm({
      title: 'Confirmar CPF',
      message: `O CPF ${maskCpf(digits)} não poderá ser alterado nem removido depois de salvo. Confira os números antes de continuar.`,
      confirmLabel: 'Salvar CPF',
      cancelLabel: 'Revisar',
      icon: <ShieldAlert size={sizes.iconMd} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />,
    }).then((confirmed) => {
      setPending(false);
      if (!confirmed) return;
      void saveCpf(digits).then((result) => {
        if (result === 'saved') setEditing(false);
        if (result === 'cpf_locked') {
          setEditing(false);
          void alert({ title: lockedNotice });
        }
      });
    });
  };

  if (!editing) {
    return (
      <ListRow
        title="CPF"
        subtitle="Não informado"
        divider
        onPress={start}
        trailing={<Pencil size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
      />
    );
  }

  const busy = saving || pending;

  return (
    <View style={styles.container}>
      <Input
        label="CPF"
        placeholder="000.000.000-00"
        keyboardType="number-pad"
        maxLength={14}
        editable={!busy}
        value={draft}
        error={invalid !== null}
        helper="Só pode ser informado uma vez e não poderá ser alterado depois."
        onChangeText={(text) => {
          setInvalid(null);
          setError(null);
          setDraft(maskCpf(text));
        }}
        onSubmitEditing={submit}
      />
      <InlineError message={invalid ?? error} />
      <View style={styles.actions}>
        <Button
          variant="text"
          label="Cancelar"
          disabled={busy}
          onPress={() => {
            setEditing(false);
          }}
          style={styles.touch}
        />
        <Button label={saving ? 'Salvando...' : 'Salvar'} disabled={busy} onPress={submit} style={styles.save} />
      </View>
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    container: {
      padding: layout.cardPadding,
      gap: spacing.sm,
      borderBottomWidth: sizes.hairline,
      borderBottomColor: colors.border,
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: spacing.md,
    },
    touch: {
      minHeight: minTouchTarget,
    },
    save: {
      paddingHorizontal: spacing.xxl,
    },
  }),
);
