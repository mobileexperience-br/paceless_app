import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight, Dumbbell, Footprints, PersonStanding, Watch } from 'lucide-react-native';
import { IconBadge } from '@/components/IconBadge';
import { Text } from '@/components/Text';
import { activityLabels, type Activity } from '@/lib/activities';
import { dayLabel, formatDuration } from '@/lib/activityStats';
import { sourceLabel } from '@/lib/healthHubLabels';
import { STAGGER_MAX_ITEMS, staggerDelay } from '@/lib/motionTiming';
import { distanceLabel, formatDistance, formatPaceForUnit, paceLabel } from '@/lib/units';
import { usePreferences } from '@/hooks/usePreferences';
import { useTheme } from '@/hooks/useTheme';
import { layout, motion, radius, shadows, sizes, spacing } from '@/theme';
import { PressableScale } from './PressableScale';

interface ActivityRowProps {
  activity: Activity;
  now: Date;
  index?: number;
  animateEntrance?: boolean;
}

const METERS_PER_KM = 1000;
const ROW_MIN_HEIGHT = 72;

const activityIcons: Record<Activity['type'], LucideIcon> = {
  run: Footprints,
  walk: PersonStanding,
  strength: Dumbbell,
};

export function ActivityRow({ activity, now, index = 0, animateEntrance = false }: ActivityRowProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const reduced = useReducedMotion();
  const { distanceUnit } = usePreferences();
  const Icon = activityIcons[activity.type];
  const title = activity.sessionTitle ?? activityLabels[activity.type];
  const hasDistance = activity.type !== 'strength' && activity.distanceMeters > 0;
  const pace = hasDistance ? activity.durationSeconds / (activity.distanceMeters / METERS_PER_KM) : null;
  const parts = [dayLabel(activity.startedAt, now), formatDuration(activity.durationSeconds)];
  if (pace !== null) parts.push(`${formatPaceForUnit(pace, distanceUnit)} ${paceLabel(distanceUnit)}`);
  if (activity.pending === true) parts.push('Aguardando conexão');
  const subtitle = parts.join(' · ');
  const distance = hasDistance ? formatDistance(activity.distanceMeters, distanceUnit, 2) : null;
  const origin = sourceLabel(activity.source, activity.sourceName);
  const label = [title, subtitle, distance !== null ? `${distance} ${distanceLabel(distanceUnit)}` : null, origin !== null ? `importado de ${origin}` : null]
    .filter(Boolean)
    .join(', ');
  const entering = animateEntrance && !reduced && index < STAGGER_MAX_ITEMS
    ? FadeInDown.duration(motion.base)
        .delay(staggerDelay(index, motion.stagger))
        .easing(motion.emphasizedDecel)
        .withInitialValues({ opacity: 0, translateY: motion.rowOffset })
    : null;

  return (
    <Animated.View {...(entering ? { entering } : {})} style={[styles.card, shadows.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <PressableScale
        accessibilityLabel={label}
        onPress={() => {
          router.push({ pathname: '/activity/[id]', params: { id: activity.id } });
        }}
        style={styles.row}
      >
        <IconBadge size={sizes.badgeLg}>
          <Icon size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
        </IconBadge>
        <View style={styles.content}>
          <Text variant="bodyStrong">{title}</Text>
          <View style={styles.meta}>
            <Text variant="caption" color={colors.textSecondary} style={styles.metaText}>
              {subtitle}
            </Text>
            {origin !== null ? <Watch size={sizes.iconSm} color={colors.textSecondary} strokeWidth={sizes.iconStroke} /> : null}
          </View>
        </View>
        {distance !== null ? (
          <View style={styles.distance}>
            <Text variant="metric" style={styles.tabular}>{distance}</Text>
            <Text variant="caption" color={colors.textSecondary}>{distanceLabel(distanceUnit)}</Text>
          </View>
        ) : null}
        <ChevronRight size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: sizes.hairline,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: ROW_MIN_HEIGHT,
    borderRadius: radius.lg - sizes.hairline,
    paddingVertical: spacing.md,
    paddingHorizontal: layout.cardPadding,
  },
  content: {
    flex: 1,
    gap: spacing.xs,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  metaText: {
    flexShrink: 1,
  },
  distance: {
    alignItems: 'flex-end',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
