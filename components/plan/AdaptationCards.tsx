import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowDownLeft, ArrowUpRight, PauseCircle, Repeat, Stethoscope, X } from 'lucide-react-native';
import { Button, Card, Text } from '@/components';
import type { AdjustmentDecision } from '@/lib/adaptation';
import type { UseAdaptation } from '@/hooks/useAdaptation';
import { useTheme } from '@/hooks/useTheme';
import { sizes, spacing } from '@/theme';

const ICONS: Record<AdjustmentDecision, typeof Repeat> = {
  advance: ArrowUpRight,
  hold: Repeat,
  repeat: Repeat,
  regress: ArrowDownLeft,
  pause: PauseCircle,
};

interface AdaptationCardsProps {
  adaptation: UseAdaptation;
  onChanged: () => void;
}

export function AdaptationCards({ adaptation, onChanged }: AdaptationCardsProps): ReactElement | null {
  const { colors } = useTheme();
  const { state, dismissed, busy } = adaptation;
  if (state === null) return null;
  const adjustment = state.adjustment;
  const Icon = adjustment ? ICONS[adjustment.decision] : Repeat;

  return (
    <>
      {state.paused ? (
        <Card>
          <View style={styles.content}>
            <View style={styles.row}>
              <PauseCircle size={sizes.iconLg} color={colors.danger} strokeWidth={sizes.iconStroke} />
              <Text variant="bodyStrong" style={styles.flex}>Plano pausado</Text>
            </View>
            <Text variant="caption" color={colors.textSecondary}>
              Pausamos seu plano porque você relatou dor que interrompeu a corrida. Volte quando estiver sem dor. Se ela persistir, procure um médico ou fisioterapeuta.
            </Text>
            <Button
              label={busy ? 'Retomando...' : 'Estou sem dor, retomar plano'}
              disabled={busy}
              onPress={() => {
                void adaptation.resume().then((ok) => {
                  if (ok) onChanged();
                });
              }}
            />
          </View>
        </Card>
      ) : null}

      {state.nextDaySessionId !== null ? (
        <Card>
          <View style={styles.content}>
            <View style={styles.row}>
              <Stethoscope size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
              <Text variant="bodyStrong" style={styles.flex}>Como você acordou hoje?</Text>
            </View>
            <Text variant="caption" color={colors.textSecondary}>
              Sentiu alguma dor depois do treino de ontem?
            </Text>
            <View style={styles.actions}>
              <Button label="Sem dor" variant="secondary" disabled={busy} onPress={() => { void adaptation.answerNextDay(false); }} />
              <Button label="Estou com dor" variant="secondary" disabled={busy} onPress={() => { void adaptation.answerNextDay(true); }} />
            </View>
          </View>
        </Card>
      ) : null}

      {adjustment !== null && !dismissed ? (
        <Card>
          <View style={styles.content}>
            <View style={styles.row}>
              <Icon size={sizes.iconLg} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
              <Text variant="bodyStrong" style={styles.flex}>Ajuste da semana</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Dispensar ajuste" hitSlop={sizes.hitSlop} onPress={adaptation.dismiss}>
                <X size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
              </Pressable>
            </View>
            <Text variant="body">{adjustment.reason}</Text>
          </View>
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  actions: {
    gap: spacing.xs,
  },
});
