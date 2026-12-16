import type { ReactElement } from 'react';
import { Timer } from 'lucide-react-native';
import { formatElapsed } from '@/hooks/useStopwatch';
import { useTheme } from '@/hooks/useTheme';
import { elapsedSeconds, fastestSplitPace, paceSeries } from '@/lib/activityDetail/derive';
import { rollingMedian, sameDuration } from '@/lib/activityDetail/insights';
import type { ActivityDetail } from '@/lib/activityDetail/parse';
import { samplePaceSeries, type ActivitySample } from '@/lib/activityDetail/samples';
import { splitMetersFor } from '@/lib/splits';
import { distanceLabel, formatDistance, formatPaceForUnit, paceLabel } from '@/lib/units';
import type { DistanceUnit } from '@/types/preferences';
import { AreaChart } from './AreaChart';
import { DetailSection, ValueRows, type LabeledValue } from './DetailParts';

interface PaceSectionProps {
  detail: ActivityDetail;
  unit: DistanceUnit;
  streams: readonly ActivitySample[];
}

const MS_PER_SECOND = 1000;
const SMOOTH_WINDOW = 3;
const PACE_INFO = 'Ritmo é o tempo gasto para percorrer 1 km (ou 1 milha). Quanto menor o número, mais rápido você correu.';

export function PaceSection({ detail, unit, streams }: PaceSectionProps): ReactElement | null {
  const { colors } = useTheme();
  const fromSamples = samplePaceSeries(streams, detail.distanceMeters);
  const raw = fromSamples.length >= 2 ? fromSamples : paceSeries(detail.route, detail.distanceMeters);
  const points = rollingMedian(raw, SMOOTH_WINDOW);
  const fastest = fastestSplitPace(detail.splits, splitMetersFor(unit));
  const elapsed = elapsedSeconds(detail.startedAt, detail.endedAt);
  if (points.length < 2 && fastest === null) return null;
  const suffix = paceLabel(unit);
  const rows: LabeledValue[] = [];
  if (elapsed !== null && !sameDuration(elapsed, detail.durationSeconds)) {
    rows.push({ label: 'Tempo decorrido', value: formatElapsed(elapsed * MS_PER_SECOND) });
  }
  if (fastest !== null) rows.push({ label: 'Parcial mais rápida', value: `${formatPaceForUnit(fastest, unit)} ${suffix}` });

  return (
    <DetailSection title="Ritmo" icon={Timer} info={PACE_INFO}>
      <AreaChart
        points={points}
        color={colors.chartPace}
        invert
        formatY={(value) => formatPaceForUnit(value, unit)}
        formatX={(value) => `${formatDistance(value, unit, 1)} ${distanceLabel(unit)}`}
        describe={(min, max, avg) => `Ritmo de ${formatPaceForUnit(min, unit)} a ${formatPaceForUnit(max, unit)} ${suffix}, média ${formatPaceForUnit(avg, unit)}`}
      />
      <ValueRows rows={rows} />
    </DetailSection>
  );
}
