import { memo, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, ClipboardList } from 'lucide-react-native';
import { Card, Text } from '@/components';
import { currentWeekNumber, findWeek } from '@/lib/planProgress';
import { createStyles, opacity, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ActivePlan } from '@/types/training';

interface PlanCardProps {
  plan: ActivePlan | null;
  loading: boolean;
}

function PlanCardView({ plan, loading }: PlanCardProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const hidden = loading && plan === null ? styles.hidden : undefined;
  const target = plan ? '/plan' : '/plan/settings';
  const weekNumber = plan ? currentWeekNumber(plan) : 0;
  const currentWeek = plan ? findWeek(plan, weekNumber) : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={plan ? `Plano atual: ${plan.name}. Abrir plano` : 'Nenhum plano ativo. Configurar plano'}
      accessibilityState={{ busy: loading && plan === null }}
      onPress={() => {
        router.push(target);
      }}
    >
      {({ pressed }) => (
        <Card style={pressed ? styles.pressed : undefined}>
          <View style={styles.row}>
            <View style={styles.texts}>
              <Text variant="captionStrong">Plano atual</Text>
              <Text variant="title3" style={[styles.planTitle, hidden]} numberOfLines={2}>
                {plan ? plan.name : 'Nenhum plano ativo'}
              </Text>
              <View style={[styles.meta, hidden]}>
                <ClipboardList size={sizes.iconSm} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
                <Text variant="caption" color={colors.textSecondary} style={styles.metaText}>
                  {plan && currentWeek
                    ? `Semana ${String(weekNumber)} de ${String(plan.fullWeeks)} • ${String(currentWeek.done)}/${String(currentWeek.total)} treinos`
                    : 'Nenhuma semana em andamento'}
                </Text>
              </View>
            </View>
            <ChevronRight size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    texts: {
      flexGrow: 1,
      flexShrink: 1,
    },
    planTitle: {
      marginTop: spacing.xs,
    },
    meta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    metaText: {
      flexShrink: 1,
    },
    hidden: {
      opacity: opacity.hidden,
    },
    pressed: {
      backgroundColor: colors.track,
    },
  }),
);

export const PlanCard = memo(PlanCardView);
