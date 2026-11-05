import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pencil } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { ListRow } from '@/components/ListRow';
import { Text } from '@/components/Text';
import { useUpdateName } from '@/hooks/useUpdateName';
import { createStyles, layout, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

const minTouchTarget = 44;

interface NameFieldProps {
  name: string | null;
  editing: boolean;
  onStart: () => void;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onSavingChange: (saving: boolean) => void;
}

export function NameField({
  name,
  editing,
  onStart,
  onClose,
  onDirtyChange,
  onSavingChange,
}: NameFieldProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { saving, error, save, clearError } = useUpdateName();
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    onDirtyChange(editing && draft !== (name ?? ''));
  }, [editing, draft, name, onDirtyChange]);

  useEffect(() => {
    onSavingChange(saving);
  }, [saving, onSavingChange]);

  const start = (): void => {
    clearError();
    setNotice(null);
    setDraft(name ?? '');
    onStart();
  };

  const cancel = (): void => {
    clearError();
    onClose();
  };

  const submit = (): void => {
    void save(draft).then((saved) => {
      if (saved) {
        onClose();
        setNotice('Nome atualizado');
      }
    });
  };

  if (!editing) {
    return (
      <>
        <ListRow
          title="Nome"
          subtitle={name ?? 'Não informado'}
          divider
          onPress={start}
          trailing={<Pencil size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
        />
        {notice ? (
          <Text variant="caption" accessibilityLiveRegion="polite" style={styles.hidden}>
            {notice}
          </Text>
        ) : null}
      </>
    );
  }

  return (
    <View style={styles.container}>
      <Text variant="bodyStrong">Nome</Text>
      <Input
        value={draft}
        onChangeText={(text) => {
          clearError();
          setDraft(text);
        }}
        editable={!saving}
        autoFocus
        autoCapitalize="words"
        autoComplete="name"
        maxLength={60}
        placeholder="Seu nome"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {error ? (
        <Text variant="caption" color={colors.danger}>
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button variant="text" label="Cancelar" disabled={saving} onPress={cancel} style={styles.touch} />
        <Button
          variant="primary"
          label={saving ? 'Salvando...' : 'Salvar'}
          disabled={saving}
          onPress={submit}
          style={styles.save}
        />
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
    hidden: {
      position: 'absolute',
      width: 1,
      height: 1,
      opacity: 0,
    },
    touch: {
      minHeight: minTouchTarget,
    },
    save: {
      paddingHorizontal: spacing.xxl,
    },
  }),
);
