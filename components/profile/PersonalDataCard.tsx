import { useEffect, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pencil } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { InlineError } from '@/components/InlineError';
import { ListRow } from '@/components/ListRow';
import { PersonalDataForm } from '@/components/profile/PersonalDataForm';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { useProfile } from '@/hooks/useProfile';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { useUpdatePersonalData } from '@/hooks/useUpdatePersonalData';
import { cachedFieldLabel } from '@/lib/cachedFieldLabel';
import type { ViewInstance } from '@/lib/keyboardReveal';
import type { PersonalField } from '@/lib/personalCompletion';
import { ageFromBirthDate, formatBirthDate, formatWeightKg } from '@/lib/personalData';
import {
  buildPatch,
  draftErrorsFor,
  draftFromProfile,
  hasErrors,
  withoutError,
  type DraftErrors,
  type PersonalDraft,
} from '@/lib/personalDraft';
import { isFieldRejection } from '@/lib/personalSaveError';
import { createStyles, layout, sizes, spacing } from '@/theme';
import { sexLabels } from '@/types/personalData';

const minTouchTarget = 44;
const notInformed = 'Não informado';

interface PersonalDataCardProps {
  editing: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRevealEditor: (field: ViewInstance | null, actions: ViewInstance | null, keyboardHeight: number) => void;
  onOfflineTap: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onSavingChange: (saving: boolean) => void;
}

export function PersonalDataCard({
  editing,
  onOpen,
  onClose,
  onRevealEditor,
  onOfflineTap,
  onDirtyChange,
  onSavingChange,
}: PersonalDataCardProps): ReactElement | null {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { profile, cached, loading, offline } = useProfile();
  const { saving, error, save, setError } = useUpdatePersonalData();
  const [baseline, setBaseline] = useState<PersonalDraft>(draftFromProfile(null));
  const [draft, setDraft] = useState<PersonalDraft>(draftFromProfile(null));
  const [errors, setErrors] = useState<DraftErrors>({});
  const keyboardHeight = useKeyboardHeight();
  const focusedField = useRef<ViewInstance | null>(null);
  const actionsRef = useRef<ViewInstance | null>(null);

  useEffect(() => {
    if (editing && keyboardHeight > 0) onRevealEditor(focusedField.current, actionsRef.current, keyboardHeight);
  }, [editing, keyboardHeight, onRevealEditor]);

  useEffect(() => {
    if (!editing || keyboardHeight === 0 || (error === null && !hasErrors(errors))) return;
    onRevealEditor(focusedField.current ?? actionsRef.current, actionsRef.current, keyboardHeight);
  }, [editing, errors, error, keyboardHeight, onRevealEditor]);

  useEffect(() => {
    const changed =
      draft.birth !== baseline.birth ||
      draft.sex !== baseline.sex ||
      draft.height !== baseline.height ||
      draft.weight !== baseline.weight;
    onDirtyChange(editing && changed);
  }, [editing, draft, baseline, onDirtyChange]);

  useEffect(() => {
    onSavingChange(saving);
  }, [saving, onSavingChange]);

  if (!profile) return null;

  const start = (): void => {
    setError(null);
    setErrors({});
    const frozen = draftFromProfile(profile);
    setBaseline(frozen);
    setDraft(frozen);
    onOpen();
  };

  const handleFieldFocus = (_field: PersonalField, anchor: ViewInstance | null): void => {
    focusedField.current = anchor;
    onRevealEditor(anchor, actionsRef.current, keyboardHeight);
  };

  const clearError = (field?: keyof DraftErrors): void => {
    if (field !== undefined) setErrors((current) => withoutError(current, field));
    setError(null);
  };

  const submit = (): void => {
    const { patch, errors: found } = buildPatch(draft, baseline);
    setErrors(found);
    if (hasErrors(found)) return;
    void save(patch).then((result) => {
      if (result === 'saved') onClose();
      else if (isFieldRejection(result)) setErrors((current) => ({ ...current, ...draftErrorsFor(result) }));
    });
  };

  if (editing) {
    return (
      <View style={styles.container}>
        <PersonalDataForm
          draft={draft}
          errors={errors}
          disabled={saving}
          onChange={setDraft}
          onClearError={clearError}
          onFieldFocus={handleFieldFocus}
          onSubmit={submit}
          autoFocusBirth
        />
        <InlineError message={error} />
        <View ref={actionsRef} style={styles.actions}>
          <Button variant="text" label="Cancelar" disabled={saving} onPress={onClose} style={styles.touch} />
          <Button
            label={saving ? 'Salvando...' : 'Salvar'}
            disabled={saving}
            onPress={submit}
            style={styles.save}
          />
        </View>
      </View>
    );
  }

  const cachedLabel = cachedFieldLabel(loading, offline);
  const age = profile.birth_date === null ? null : ageFromBirthDate(profile.birth_date);
  const birthSubtitle = cached
    ? cachedLabel
    : profile.birth_date === null
      ? notInformed
      : `${age === null ? '' : `${String(age)} anos · `}${formatBirthDate(profile.birth_date)}`;
  const sexSubtitle = cached ? cachedLabel : profile.sex === null ? notInformed : sexLabels[profile.sex];
  const heightSubtitle = cached
    ? cachedLabel
    : profile.height_cm === null
      ? notInformed
      : `${String(profile.height_cm)} cm`;
  const weightSubtitle = cached
    ? cachedLabel
    : profile.weight_kg === null
      ? notInformed
      : `${formatWeightKg(profile.weight_kg)} kg`;
  const pencil = <Pencil size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />;
  const editProps = cached ? { onPress: onOfflineTap } : { onPress: start, trailing: pencil };

  return (
    <>
      <ListRow title="Data de nascimento" subtitle={birthSubtitle} divider {...editProps} />
      <ListRow title="Sexo" subtitle={sexSubtitle} divider {...editProps} />
      <ListRow title="Altura" subtitle={heightSubtitle} divider {...editProps} />
      <ListRow title="Peso" subtitle={weightSubtitle} divider {...editProps} />
    </>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    container: {
      padding: layout.cardPadding,
      gap: spacing.md,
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
