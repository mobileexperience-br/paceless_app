import { useRef, type ReactElement } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { ViewInstance } from '@/lib/keyboardReveal';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { SelectableCard } from '@/components/paywall/SelectableCard';
import { useTheme } from '@/hooks/useTheme';
import { ageFromBirthDate, maskBirthDate, maskWeightKg, parseBirthDate } from '@/lib/personalData';
import type { DraftErrors, PersonalDraft } from '@/lib/personalDraft';
import { layout, spacing } from '@/theme';
import { sexLabels, sexOptions } from '@/types/personalData';

type ErrorField = keyof DraftErrors;

interface PersonalDataFormProps {
  draft: PersonalDraft;
  errors: DraftErrors;
  disabled?: boolean;
  onChange: (draft: PersonalDraft) => void;
  onClearError: (field?: ErrorField) => void;
  onFieldLayout?: (field: ErrorField, y: number) => void;
  onFieldFocus?: (field: ErrorField, anchor: ViewInstance | null) => void;
  onSubmit?: () => void;
  autoFocusBirth?: boolean;
}

function ageHelper(birth: string): string | undefined {
  const iso = parseBirthDate(birth);
  const age = iso === null ? null : ageFromBirthDate(iso);
  return age === null ? undefined : `${String(age)} anos`;
}

export function PersonalDataForm({
  draft,
  errors,
  disabled,
  onChange,
  onClearError,
  onFieldLayout,
  onFieldFocus,
  onSubmit,
  autoFocusBirth,
}: PersonalDataFormProps): ReactElement {
  const { colors } = useTheme();
  const age = ageHelper(draft.birth);
  const update = (next: PersonalDraft, field?: ErrorField): void => {
    onChange(next);
    onClearError(field);
  };
  const birthAnchor = useRef<ViewInstance | null>(null);
  const heightAnchor = useRef<ViewInstance | null>(null);
  const weightAnchor = useRef<ViewInstance | null>(null);
  const reportLayout = (field: ErrorField) => (event: LayoutChangeEvent): void => {
    onFieldLayout?.(field, event.nativeEvent.layout.y);
  };
  const errorText = (message: string | undefined): ReactElement | null =>
    message ? (
      <Text variant="caption" color={colors.danger}>
        {message}
      </Text>
    ) : null;

  return (
    <View style={styles.form}>
      <View ref={birthAnchor} style={styles.field} onLayout={reportLayout('birth')}>
        <Input
          label="Data de nascimento"
          placeholder="DD/MM/AAAA"
          keyboardType="number-pad"
          autoFocus={autoFocusBirth}
          maxLength={10}
          editable={!disabled}
          value={draft.birth}
          onFocus={() => {
            onFieldFocus?.('birth', birthAnchor.current);
          }}
          error={errors.birth !== undefined}
          {...(age === undefined ? {} : { helper: age })}
          onChangeText={(text) => {
            update({ ...draft, birth: maskBirthDate(text) }, 'birth');
          }}
        />
        {errorText(errors.birth)}
      </View>

      <View style={styles.field}>
        <Text variant="captionStrong" color={colors.textSecondary}>
          Sexo
        </Text>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {sexOptions.map((option) => (
            <SelectableCard
              key={option}
              active={draft.sex === option}
              disabled={disabled === true}
              onPress={() => {
                update({ ...draft, sex: draft.sex === option ? null : option });
              }}
            >
              <Text variant="bodyStrong">{sexLabels[option]}</Text>
            </SelectableCard>
          ))}
        </View>
      </View>

      <View ref={heightAnchor} style={styles.field} onLayout={reportLayout('height')}>
        <Input
          label="Altura (cm)"
          placeholder="Ex.: 170"
          keyboardType="number-pad"
          maxLength={3}
          editable={!disabled}
          value={draft.height}
          onFocus={() => {
            onFieldFocus?.('height', heightAnchor.current);
          }}
          error={errors.height !== undefined}
          onChangeText={(text) => {
            update({ ...draft, height: text.replace(/\D/g, '') }, 'height');
          }}
        />
        {errorText(errors.height)}
      </View>

      <View ref={weightAnchor} style={styles.field} onLayout={reportLayout('weight')}>
        <Input
          label="Peso (kg)"
          placeholder="Ex.: 65,5"
          keyboardType="decimal-pad"
          maxLength={5}
          editable={!disabled}
          value={draft.weight}
          error={errors.weight !== undefined}
          returnKeyType="done"
          onFocus={() => {
            onFieldFocus?.('weight', weightAnchor.current);
          }}
          onSubmitEditing={onSubmit}
          onChangeText={(text) => {
            update({ ...draft, weight: maskWeightKg(text) }, 'weight');
          }}
        />
        {errorText(errors.weight)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  field: {
    gap: spacing.xs,
  },
  options: {
    gap: layout.cardGap,
  },
});
