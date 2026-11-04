import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Input } from '@/components/Input';
import { Text } from '@/components/Text';
import { SelectableCard } from '@/components/paywall/SelectableCard';
import { useTheme } from '@/hooks/useTheme';
import { ageFromBirthDate, maskBirthDate, parseBirthDate } from '@/lib/personalData';
import type { DraftErrors, PersonalDraft } from '@/lib/personalDraft';
import { layout, spacing } from '@/theme';
import { sexLabels, sexOptions } from '@/types/personalData';

interface PersonalDataFormProps {
  draft: PersonalDraft;
  errors: DraftErrors;
  disabled?: boolean;
  onChange: (draft: PersonalDraft) => void;
}

function ageHelper(birth: string): string | undefined {
  const iso = parseBirthDate(birth);
  const age = iso === null ? null : ageFromBirthDate(iso);
  return age === null ? undefined : `${String(age)} anos`;
}

export function PersonalDataForm({ draft, errors, disabled, onChange }: PersonalDataFormProps): ReactElement {
  const { colors } = useTheme();
  const age = ageHelper(draft.birth);
  const errorText = (message: string | undefined): ReactElement | null =>
    message ? (
      <Text variant="caption" color={colors.danger}>
        {message}
      </Text>
    ) : null;

  return (
    <View style={styles.form}>
      <View style={styles.field}>
        <Input
          label="Data de nascimento"
          placeholder="DD/MM/AAAA"
          keyboardType="number-pad"
          maxLength={10}
          editable={!disabled}
          value={draft.birth}
          error={errors.birth !== undefined}
          {...(age === undefined ? {} : { helper: age })}
          onChangeText={(text) => {
            onChange({ ...draft, birth: maskBirthDate(text) });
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
                onChange({ ...draft, sex: draft.sex === option ? null : option });
              }}
            >
              <Text variant="bodyStrong">{sexLabels[option]}</Text>
            </SelectableCard>
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Input
          label="Altura (cm)"
          placeholder="Ex.: 170"
          keyboardType="number-pad"
          maxLength={3}
          editable={!disabled}
          value={draft.height}
          error={errors.height !== undefined}
          onChangeText={(text) => {
            onChange({ ...draft, height: text.replace(/\D/g, '') });
          }}
        />
        {errorText(errors.height)}
      </View>

      <View style={styles.field}>
        <Input
          label="Peso (kg)"
          placeholder="Ex.: 65,5"
          keyboardType="decimal-pad"
          maxLength={5}
          editable={!disabled}
          value={draft.weight}
          error={errors.weight !== undefined}
          onChangeText={(text) => {
            onChange({ ...draft, weight: text.replace(/[^\d.,]/g, '') });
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
