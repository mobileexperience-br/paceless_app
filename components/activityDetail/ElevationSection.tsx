import type { ReactElement } from 'react';
import { Mountain } from 'lucide-react-native';
import { formatElapsed } from '@/hooks/useStopwatch';
import { useTheme } from '@/hooks/useTheme';
import { elevationSeries, elevationStats, type ActivitySample } from '@/lib/activityDetail/samples';
import { distanceLabel, formatDistance } from '@/lib/units';
import type { DistanceUnit } from '@/types/preferences';
import { AreaChart } from './AreaChart';
import { DetailSection, ValueRows } from './DetailParts';

interface ElevationSectionProps {
  streams: readonly ActivitySample[];
  unit: DistanceUnit;
}

const MS_PER_SECOND = 1000;
const ELEVATION_INFO = 'Altitude ao longo do percurso. Ganho e perda somam só variações acima de 3 m, para ignorar ruído do sensor.';

function meters(value: number): string {
  return `${String(Math.round(value))} m`;
}

export function ElevationSection({ streams, unit }: ElevationSectionProps): ReactElement | null {
  const { colors } = useTheme();
  const stats = elevationStats(streams);
  const points = elevationSeries(streams);
  if (stats === null || points.length < 2) return null;
  const byDistance = streams.some((sample) => sample.distanceM !== null || sample.speedMps !== null);
  const rows = [
    { label: 'Ganho de elevação', value: meters(stats.ascent) },
    { label: 'Perda de elevação', value: meters(stats.descent) },
    { label: 'Elevação máxima', value: meters(stats.max) },
  ];

  return (
    <DetailSection title="Elevação" icon={Mountain} info={ELEVATION_INFO}>
      <AreaChart
        points={points}
        color={colors.chartElevation}
        formatY={meters}
        formatX={(value) => (byDistance ? `${formatDistance(value, unit, 1)} ${distanceLabel(unit)}` : formatElapsed(value * MS_PER_SECOND))}
        describe={(min, max, avg) => `Elevação de ${meters(min)} a ${meters(max)}, média ${meters(avg)}`}
      />
      <ValueRows rows={rows} />
    </DetailSection>
  );
}
