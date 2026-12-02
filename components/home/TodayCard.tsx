import { memo, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarCheck, Dumbbell, Footprints, Moon, type LucideIcon } from 'lucide-react-native';
import { IconBadge, Card, Text } from '@/components';
import { loadingView, todayViewOf, type TodayIcon } from '@/lib/todayView';
import { sizes, spacing, createStyles } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ActivePlan } from '@/types/training';

interface TodayCardProps {
  plan: ActivePlan | null;
  loading: boolean;
  today: string;
  startsOn: string | null;
  attempt: number;
  levelUnavailable: boolean;
  canAdvance: boolean;
}

const iconByKey: Record<TodayIcon, LucideIcon> = {
  calendar: CalendarCheck,
  moon: Moon,
  footprints: Footprints,
  dumbbell: Dumbbell,
};

function TodayCardView({ plan, loading, today, startsOn, attempt, levelUnavailable, canAdvance }: TodayCardProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const showLoading = loading && plan === null;
  const view = showLoading ? loadingView : todayViewOf(plan, today, startsOn, levelUnavailable, canAdvance, attempt);
  const Icon = iconByKey[view.icon];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${view.title}. ${view.detail}`}
      accessibilityState={{ busy: showLoading }}
      onPress={() => {
        router.push(view.route);
      }}
    >
      {({ pressed }) => (
        <Card style={pressed ? styles.pressed : undefined}>
          <Text variant="captionStrong">Próximo treino</Text>
          <View style={styles.row}>
            <IconBadge tone="primary" size={sizes.badgeLg}>
              <Icon size={sizes.iconLg} color={colors.onPrimary} strokeWidth={sizes.iconStroke} />
            </IconBadge>
            <View style={styles.texts}>
              <Text variant="bodyStrong" numberOfLines={2}>
                {view.title}
              </Text>
              <Text variant="caption" color={colors.textSecondary} numberOfLines={2}>
                {view.detail}
              </Text>
            </View>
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
      marginTop: spacing.md,
    },
    texts: {
      flexGrow: 1,
      flexShrink: 1,
      gap: spacing.xs,
    },
    pressed: {
      backgroundColor: colors.track,
    },
  }),
);

export const TodayCard = memo(TodayCardView);
