import type { ReactElement } from 'react';
import { useRouter } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { Dumbbell, Footprints, PersonStanding } from 'lucide-react-native';
import { Card } from '@/components/Card';
import { IconBadge } from '@/components/IconBadge';
import { ListRow } from '@/components/ListRow';
import { activityLabels, type Activity } from '@/lib/activities';
import { sourceLabel } from '@/lib/healthHubLabels';
import { dayLabel, formatDuration } from '@/lib/activityStats';
import { usePreferences } from '@/hooks/usePreferences';
import type { DistanceUnit } from '@/types/preferences';
import { distanceLabel, formatDistance } from '@/lib/units';
import { sizes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface ActivityRowProps {
  activity: Activity;
  now: Date;
}

const EMPTY_DISTANCE = '—';

const activityIcons: Record<Activity['type'], LucideIcon> = {
  run: Footprints,
  walk: PersonStanding,
  strength: Dumbbell,
};

function distanceValueOf(distanceMeters: number, unit: DistanceUnit): string {
  const text = formatDistance(distanceMeters, unit, 2);
  return Number(text.replace(',', '.')) > 0 ? `${text} ${distanceLabel(unit)}` : EMPTY_DISTANCE;
}

export function ActivityRow({ activity, now }: ActivityRowProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { distanceUnit } = usePreferences();
  const hasDistance = activity.type !== 'strength';
  const Icon = activityIcons[activity.type];
  const base = `${dayLabel(activity.startedAt, now)} • ${formatDuration(activity.durationSeconds)}`;
  const subtitle = activity.pending ? `${base} • Aguardando conexão` : base;
  const distance = hasDistance ? distanceValueOf(activity.distanceMeters, distanceUnit) : undefined;
  const origin = sourceLabel(activity.source, activity.sourceName);
  const title = activity.sessionTitle ?? activityLabels[activity.type];

  return (
    <Card flush>
      <ListRow
        title={title}
        subtitle={subtitle}
        onPress={() => {
          router.push({ pathname: '/activity/[id]', params: { id: activity.id } });
        }}
        {...(distance ? { value: distance } : {})}
        {...(origin ? { meta: origin, accessibilityLabel: `${title}, importado de ${origin}` } : {})}
        leading={
          <IconBadge size={sizes.badgeLg}>
            <Icon size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
          </IconBadge>
        }
      />
    </Card>
  );
}
