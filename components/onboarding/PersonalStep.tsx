import { useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, InlineError, Text } from '@/components';
import { PersonalDataForm } from '@/components/profile/PersonalDataForm';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { useUpdatePersonalData } from '@/hooks/useUpdatePersonalData';
import { HEALTH_DISCLAIMER } from '@/lib/healthDisclaimer';
import { buildPatch, emptyDraft, hasErrors, type DraftErrors, type PersonalDraft } from '@/lib/personalDraft';
import { createStyles, layout, spacing } from '@/theme';

interface PersonalStepProps {
  onDone: () => void;
}

export function PersonalStep({ onDone }: PersonalStepProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { saving, error, save } = useUpdatePersonalData();
  const [draft, setDraft] = useState<PersonalDraft>(emptyDraft);
  const [errors, setErrors] = useState<DraftErrors>({});
  const filled = draft.birth !== '' || draft.sex !== null || draft.height !== '' || draft.weight !== '';

  const submit = (): void => {
    const { patch, errors: found } = buildPatch(draft);
    setErrors(found);
    if (hasErrors(found)) return;
    void save(patch).then((saved) => {
      if (saved) onDone();
    });
  };

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.intro}>
          <Text variant="title1">Conte um pouco sobre você</Text>
          <Text variant="body" color={colors.textSecondary}>
            Opcional. Usamos esses dados para personalizar seu plano e suas métricas. Você pode editar depois
            em Minha conta.
          </Text>
        </View>
        <PersonalDataForm draft={draft} errors={errors} disabled={saving} onChange={setDraft} />
        <InlineError message={error} />
      </ScrollView>

      <View style={styles.footer}>
        <Text variant="caption" color={colors.textSecondary} center>
          {HEALTH_DISCLAIMER}
        </Text>
        <Button
          label={saving ? 'Salvando...' : 'Continuar'}
          disabled={!filled || saving}
          onPress={submit}
        />
        <Button variant="text" label="Pular" disabled={saving} onPress={onDone} />
      </View>
    </>
  );
}

const makeStyles = createStyles(() =>
  StyleSheet.create({
    scroll: {
      flex: 1,
    },
    body: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.xxl,
      paddingBottom: spacing.xxl,
      gap: spacing.xxl,
    },
    intro: {
      gap: spacing.sm,
    },
    footer: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: spacing.xxl,
      gap: spacing.md,
    },
  }),
);
