import type { ReactElement } from 'react';
import { Footprints } from 'lucide-react-native';
import { formatElapsed } from '@/hooks/useStopwatch';
import { useTheme } from '@/hooks/useTheme';
import { cadenceSeries, cadenceStats, type ActivitySample } from '@/lib/activityDetail/samples';
import { AreaChart } from './AreaChart';
import { DetailSection, ValueRows } from './DetailParts';

interface CadenceSectionProps {
  streams: readonly ActivitySample[];
  perLeg: boolean;
}

const MS_PER_SECOND = 1000;
const CADENCE_INFO = 'Passos por minuto (ppm) enquanto você se movia. Cadência mais alta costuma indicar passadas mais curtas e eficientes.';

function spm(value: number): string {
  return String(Math.round(value));
}

export function CadenceSection({ streams, perLeg }: CadenceSectionProps): ReactElement | null {
  const { colors } = useTheme();
  const stats = cadenceStats(streams, perLeg);
  const points = cadenceSeries(streams, perLeg);
  if (stats === null || points.length < 2) return null;
  const rows = [
    { label: 'Cadência média', value: `${spm(stats.avg)} ppm` },
    { label: 'Cadência máxima', value: `${spm(stats.max)} ppm` },
  ];

  return (
    <DetailSection title="Cadência" icon={Footprints} info={CADENCE_INFO}>
      <AreaChart
        points={points}
        color={colors.chartCadence}
        formatY={spm}
        formatX={(value) => formatElapsed(value * MS_PER_SECOND)}
        describe={(min, max, avg) => `Cadência de ${spm(min)} a ${spm(max)} passos por minuto, média ${spm(avg)}`}
      />
      <ValueRows rows={rows} />
    </DetailSection>
  );
}
