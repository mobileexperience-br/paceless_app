import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import { KeyboardAvoidingView, Keyboard, Platform, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Text } from '@/components';
import { PersonalDataForm, type FocusRequest } from '@/components/profile/PersonalDataForm';
import { PersonalStepFooter } from '@/components/onboarding/PersonalStepFooter';
import { useProfile } from '@/hooks/useProfile';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { useUpdatePersonalData } from '@/hooks/useUpdatePersonalData';
import { HEALTH_DISCLAIMER } from '@/lib/healthDisclaimer';
import {
  missingPersonalFields,
  nextEmptyField,
  personalFieldOrder,
  type PersonalField,
} from '@/lib/personalCompletion';
import {
  buildPatch,
  changedFields,
  draftErrorsFor,
  draftFromProfile,
  hasErrors,
  withoutError,
  type DraftErrors,
  type PersonalDraft,
} from '@/lib/personalDraft';
import { isFieldRejection } from '@/lib/personalSaveError';
import { personalStepTitle } from '@/lib/onboardingSteps';
import { createStyles, layout, spacing } from '@/theme';

interface PersonalStepProps {
  edits: Partial<PersonalDraft>;
  onEditsChange: (edits: Partial<PersonalDraft>) => void;
  onSavingChange: (saving: boolean) => void;
  onDone: () => void;
}

interface FieldPositions {
  form: number;
  fields: Partial<Record<PersonalField, number>>;
}

export function PersonalStep({ edits, onEditsChange, onSavingChange, onDone }: PersonalStepProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { profile } = useProfile();
  const { saving, error, save, setError } = useUpdatePersonalData();
  const baseline = useMemo<PersonalDraft>(() => draftFromProfile(profile), [profile]);
  const draft: PersonalDraft = { ...baseline, ...edits };
  const [errors, setErrors] = useState<DraftErrors>({});
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [footerHeight, setFooterHeight] = useState<number>(0);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<FieldPositions>({ form: 0, fields: {} });
  const mounted = useRef<boolean>(false);
  useEffect(() => {
    mounted.current = true;
    return (): void => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    onSavingChange(saving);
    return (): void => {
      onSavingChange(false);
    };
  }, [saving, onSavingChange]);

  const nextField = nextEmptyField(draft);
  const filledCount = personalFieldOrder.length - missingPersonalFields(draft).length;

  const scrollToFirstError = (found: DraftErrors): void => {
    const offsets = (Object.keys(found) as (keyof DraftErrors)[])
      .map((field) => positions.current.fields[field])
      .filter((y): y is number => y !== undefined);
    if (offsets.length === 0) return;
    const target = positions.current.form + Math.min(...offsets) - spacing.xl;
    scrollRef.current?.scrollTo({ y: Math.max(0, target), animated: true });
  };

  const clearError = (field?: keyof DraftErrors): void => {
    if (field !== undefined) setErrors((current) => withoutError(current, field));
    setError(null);
  };

  const changeDraft = (next: PersonalDraft): void => {
    onEditsChange(changedFields(next, baseline));
  };

  const revealField = (field: PersonalField): void => {
    const offset = positions.current.fields[field];
    if (offset === undefined) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, positions.current.form + offset - spacing.xl), animated: true });
  };

  const reportFormLayout = (event: LayoutChangeEvent): void => {
    positions.current.form = event.nativeEvent.layout.y;
  };

  const reportFieldLayout = (field: PersonalField, y: number): void => {
    positions.current.fields[field] = y;
  };

  const reportFooterLayout = (event: LayoutChangeEvent): void => {
    setFooterHeight(event.nativeEvent.layout.height);
  };

  const moveToField = (field: PersonalField): void => {
    if (field === 'sex') {
      Keyboard.dismiss();
      revealField('sex');
      return;
    }
    setFocusRequest((current) => ({ field, nonce: (current?.nonce ?? 0) + 1 }));
  };

  const submit = (): void => {
    const { patch, errors: found } = buildPatch(draft, baseline);
    setErrors(found);
    if (hasErrors(found)) {
      scrollToFirstError(found);
      return;
    }
    void save(patch).then((result) => {
      if (!mounted.current) return;
      if (result === 'saved') onDone();
      else if (isFieldRejection(result)) setErrors((current) => ({ ...current, ...draftErrorsFor(result) }));
    });
  };

  const onPrimaryPress = (): void => {
    if (nextField === null) submit();
    else moveToField(nextField);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.body, { paddingBottom: footerHeight + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.intro}>
          <Text variant="title1">{personalStepTitle}</Text>
          <Text variant="body" color={colors.textSecondary}>
            Precisamos desses dados para deixar seu plano e suas métricas mais precisos: data de nascimento,
            sexo, altura e peso. Você pode editar depois em Minha conta.
          </Text>
          <Text variant="captionStrong" color={colors.textSecondary}>
            {`${String(filledCount)} de ${String(personalFieldOrder.length)} preenchidos`}
          </Text>
        </View>
        <View onLayout={reportFormLayout}>
          <PersonalDataForm
            draft={draft}
            errors={errors}
            disabled={saving}
            onChange={changeDraft}
            onClearError={clearError}
            onFieldLayout={reportFieldLayout}
            onFieldFocus={revealField}
            focusRequest={focusRequest}
          />
        </View>
        <Text variant="caption" color={colors.textSecondary} center>
          {HEALTH_DISCLAIMER}
        </Text>
      </ScrollView>

      <PersonalStepFooter
        label={saving ? 'Salvando...' : nextField === null ? 'Criar meu plano' : 'Próximo'}
        disabled={saving}
        error={error}
        onPress={onPrimaryPress}
        onLayout={reportFooterLayout}
      />
    </KeyboardAvoidingView>
  );
}

const makeStyles = createStyles(() =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
    body: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.xxl,
      gap: spacing.xxl,
    },
    intro: {
      gap: spacing.sm,
    },
  }),
);
