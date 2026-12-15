import type { ReactElement } from 'react';
import { formatElapsed } from '@/hooks/useStopwatch';
import { useTheme } from '@/hooks/useTheme';
import { elapsedSeconds, fastestSplitPace, paceSeries } from '@/lib/activityDetail/derive';
import type { ActivityDetail } from '@/lib/activityDetail/parse';
import { distanceLabel, formatDistance, formatPaceForUnit, paceLabel } from '@/lib/units';
import { splitMetersFor } from '@/lib/splits';
import type { DistanceUnit } from '@/types/preferences';
import { AreaChart } from './AreaChart';
import { DetailSection, ValueRows, type LabeledValue } from './DetailParts';

interface PaceSectionProps {
  detail: ActivityDetail;
  unit: DistanceUnit;
}

const MS_PER_SECOND = 1000;

export function PaceSection({ detail, unit }: PaceSectionProps): ReactElement | null {
  const { colors } = useTheme();
  const points = paceSeries(detail.route, detail.distanceMeters);
  const fastest = fastestSplitPace(detail.splits, splitMetersFor(unit));
  const elapsed = elapsedSeconds(detail.startedAt, detail.endedAt);
  if (points.length < 2 && fastest === null) return null;
  const suffix = paceLabel(unit);
  const rows: LabeledValue[] = [];
  if (detail.avgPaceSecondsPerKm !== null) {
    rows.push({ label: 'Ritmo médio', value: `${formatPaceForUnit(detail.avgPaceSecondsPerKm, unit)} ${suffix}` });
  }
  rows.push({ label: 'Tempo em movimento', value: formatElapsed(detail.durationSeconds * MS_PER_SECOND) });
  if (elapsed !== null) rows.push({ label: 'Tempo decorrido', value: formatElapsed(elapsed * MS_PER_SECOND) });
  if (fastest !== null) rows.push({ label: 'Parcial mais rápida', value: `${formatPaceForUnit(fastest, unit)} ${suffix}` });

  return (
    <DetailSection title="Ritmo">
      <AreaChart
        points={points}
        color={colors.primaryDeep}
        invert
        formatY={(value) => formatPaceForUnit(value, unit)}
        formatX={(value) => `${formatDistance(value, unit, 1)} ${distanceLabel(unit)}`}
        accessibilityLabel="Gráfico de ritmo ao longo da distância"
      />
      <ValueRows rows={rows} />
    </DetailSection>
  );
}
