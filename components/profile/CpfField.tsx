import { useEffect, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Lock, Pencil, ShieldAlert } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { InlineError } from '@/components/InlineError';
import { Input } from '@/components/Input';
import { ListRow } from '@/components/ListRow';
import { useDialog } from '@/hooks/useDialog';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { useProfile } from '@/hooks/useProfile';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ViewInstance } from '@/lib/keyboardReveal';
import { useUpdatePersonalData } from '@/hooks/useUpdatePersonalData';
import { cachedFieldLabel } from '@/lib/cachedFieldLabel';
import { isValidCpf, maskCpf, onlyDigits } from '@/lib/personalData';
import { createStyles, layout, sizes, spacing } from '@/theme';

const minTouchTarget = 44;
const lockedNotice = 'O CPF já foi informado e não pode ser alterado.';

interface CpfFieldProps {
  editing: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRevealEditor: (field: ViewInstance | null, actions: ViewInstance | null, keyboardHeight: number) => void;
  onOfflineTap: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onSavingChange: (saving: boolean) => void;
}

export function CpfField({
  editing,
  onOpen,
  onClose,
  onRevealEditor,
  onOfflineTap,
  onDirtyChange,
  onSavingChange,
}: CpfFieldProps): ReactElement | null {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { confirm, alert } = useDialog();
  const { profile, cached, loading, offline } = useProfile();
  const { saving, error, saveCpf, setError } = useUpdatePersonalData();
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const keyboardHeight = useKeyboardHeight();
  const fieldRef = useRef<ViewInstance | null>(null);
  const actionsRef = useRef<ViewInstance | null>(null);

  useEffect(() => {
    if (editing && keyboardHeight > 0) onRevealEditor(fieldRef.current, actionsRef.current, keyboardHeight);
  }, [editing, keyboardHeight, onRevealEditor]);

  useEffect(() => {
    onDirtyChange(editing && draft !== '');
  }, [editing, draft, onDirtyChange]);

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
    return <ListRow title="CPF" subtitle={cachedFieldLabel(loading, offline)} divider onPress={onOfflineTap} />;
  }

  const start = (): void => {
    setError(null);
    setInvalid(null);
    setDraft('');
    onOpen();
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
    onSavingChange(true);
    void confirm({
      title: 'Confirmar CPF',
      message: `O CPF ${maskCpf(digits)} não poderá ser alterado nem removido depois de salvo. Confira os números antes de continuar.`,
      confirmLabel: 'Salvar CPF',
      cancelLabel: 'Revisar',
      icon: <ShieldAlert size={sizes.iconMd} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />,
    }).then(async (confirmed) => {
      setPending(false);
      if (!confirmed) {
        onSavingChange(false);
        return;
      }
      const result = await saveCpf(digits);
      if (result === 'saved') onClose();
      if (result === 'cpf_locked') {
        onClose();
        void alert({ title: lockedNotice });
      }
      onSavingChange(false);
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
    <View ref={fieldRef} style={styles.container}>
      <Input
        label="CPF"
        placeholder="000.000.000-00"
        keyboardType="number-pad"
        autoFocus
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
      <View ref={actionsRef} style={styles.actions}>
        <Button
          variant="text"
          label="Cancelar"
          disabled={busy}
          onPress={onClose}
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
