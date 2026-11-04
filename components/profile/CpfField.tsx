import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Lock, Pencil, ShieldAlert } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { InlineError } from '@/components/InlineError';
import { Input } from '@/components/Input';
import { ListRow } from '@/components/ListRow';
import { useDialog } from '@/hooks/useDialog';
import { useProfile } from '@/hooks/useProfile';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { useUpdatePersonalData } from '@/hooks/useUpdatePersonalData';
import { isValidCpf, maskCpf, onlyDigits } from '@/lib/personalData';
import { createStyles, layout, sizes, spacing } from '@/theme';

const minTouchTarget = 44;

export function CpfField(): ReactElement | null {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { confirm } = useDialog();
  const { profile } = useProfile();
  const { saving, error, save, setError } = useUpdatePersonalData();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);

  if (!profile) return null;

  if (profile.cpf !== null) {
    return (
      <ListRow
        title="CPF"
        subtitle={maskCpf(profile.cpf)}
        divider
        accessibilityHint="Não pode ser alterado"
        trailing={<Lock size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
      />
    );
  }

  const start = (): void => {
    setError(null);
    setInvalid(null);
    setDraft('');
    setEditing(true);
  };

  const submit = (): void => {
    const digits = onlyDigits(draft);
    if (!isValidCpf(digits)) {
      setInvalid('Informe um CPF válido.');
      return;
    }
    setInvalid(null);
    void confirm({
      title: 'Confirmar CPF',
      message: `O CPF ${maskCpf(digits)} não poderá ser alterado nem removido depois de salvo. Confira os números antes de continuar.`,
      confirmLabel: 'Salvar CPF',
      cancelLabel: 'Revisar',
      icon: <ShieldAlert size={sizes.iconMd} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />,
    }).then((confirmed) => {
      if (!confirmed) return;
      void save({ cpf: digits }).then((saved) => {
        if (saved) setEditing(false);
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

  return (
    <View style={styles.container}>
      <Input
        label="CPF"
        placeholder="000.000.000-00"
        keyboardType="number-pad"
        maxLength={14}
        autoFocus
        editable={!saving}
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
          disabled={saving}
          onPress={() => {
            setEditing(false);
          }}
          style={styles.touch}
        />
        <Button label={saving ? 'Salvando...' : 'Salvar'} disabled={saving} onPress={submit} style={styles.save} />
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
