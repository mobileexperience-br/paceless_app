import { useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Button, Text } from '@/components';
import { SelectableCard } from '@/components/paywall/SelectableCard';
import { useTheme } from '@/hooks/useTheme';
import { savePainReport } from '@/lib/adaptation';
import { sizes, spacing, workout } from '@/theme';

type PainChoice = 'none' | 'mild' | 'moderate' | 'strong';
type Phase = 'choosing' | 'saving' | 'saved' | 'failed';

const PAIN_LEVELS: Record<PainChoice, number> = { none: 0, mild: 2, moderate: 5, strong: 8 };
const PAIN_LABELS: Record<PainChoice, string> = {
  none: 'Sem dor',
  mild: 'Leve, sumiu ao terminar',
  moderate: 'Moderada',
  strong: 'Forte',
};
const CHOICES: readonly PainChoice[] = ['none', 'mild', 'moderate', 'strong'];

interface PainCheckProps {
  sessionId: string | null;
  activityId: string | null;
}

export function PainCheck({ sessionId, activityId }: PainCheckProps): ReactElement | null {
  const { colors } = useTheme();
  const [choice, setChoice] = useState<PainChoice | null>(null);
  const [alteredGait, setAlteredGait] = useState<boolean>(false);
  const [stopped, setStopped] = useState<boolean>(false);
  const [phase, setPhase] = useState<Phase>('choosing');
  if (sessionId === null) return null;
  const busy = phase === 'saving';
  const hurts = choice !== null && choice !== 'none';

  const submit = async (): Promise<void> => {
    if (choice === null) return;
    setPhase('saving');
    const ok = await savePainReport({
      sessionId,
      activityId,
      painLevel: PAIN_LEVELS[choice],
      alteredGait: hurts && alteredGait,
      stopped: hurts && stopped,
      nextDay: false,
    });
    setPhase(ok ? 'saved' : 'failed');
  };

  if (phase === 'saved') {
    return (
      <View style={styles.result}>
        <Check size={workout.statusIconSize} color={colors.primary} strokeWidth={sizes.iconStroke} />
        <Text variant="caption" color={colors.ink} style={styles.flex}>
          {hurts ? 'Dor registrada. Vamos ajustar seu plano com cuidado.' : 'Obrigado! Registrado sem dor.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.block}>
      <Text variant="title3" color={colors.ink}>Sentiu alguma dor?</Text>
      <Text variant="caption" color={colors.textSecondary}>
        Usamos isso para ajustar a próxima semana com segurança.
      </Text>
      <View style={styles.block} accessibilityRole="radiogroup" accessibilityLabel="Sentiu alguma dor?">
        {CHOICES.map((item) => (
          <SelectableCard key={item} active={choice === item} disabled={busy} accessibilityLabel={PAIN_LABELS[item]} onPress={() => { setChoice(item); }}>
            <Text variant="body">{PAIN_LABELS[item]}</Text>
          </SelectableCard>
        ))}
      </View>
      {hurts ? (
        <View style={styles.block}>
          <SelectableCard active={alteredGait} disabled={busy} accessibilityLabel="A dor mudou minha passada" onPress={() => { setAlteredGait(!alteredGait); }}>
            <Text variant="body">A dor mudou minha passada ou me fez mancar</Text>
          </SelectableCard>
          <SelectableCard active={stopped} disabled={busy} accessibilityLabel="Precisei parar por causa da dor" onPress={() => { setStopped(!stopped); }}>
            <Text variant="body">Precisei parar a corrida por causa da dor</Text>
          </SelectableCard>
        </View>
      ) : null}
      {phase === 'failed' ? (
        <Text variant="caption" color={colors.danger}>Não foi possível registrar. Tente de novo.</Text>
      ) : null}
      <Button
        label={busy ? 'Salvando...' : 'Registrar'}
        variant="secondary"
        disabled={choice === null || busy}
        onPress={() => { void submit(); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.xs,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
