import type { ReactElement } from 'react';
import { Activity, HeartPulse } from 'lucide-react-native';
import { formatElapsed } from '@/hooks/useStopwatch';
import { useTheme } from '@/hooks/useTheme';
import { heartRateSeries, sampleStats, zoneShares } from '@/lib/activityDetail/derive';
import type { HeartRateSample } from '@/lib/heartRate/heartRateStats.ts';
import { AreaChart } from './AreaChart';
import { DetailSection, ValueRows, type LabeledValue } from './DetailParts';
import { ZoneBars } from './ZoneBars';

interface HeartRateSectionProps {
  samples: readonly HeartRateSample[];
  maxHeartRate: number | null;
  profileMaxHeartRate: number | null;
  durationSeconds: number;
}

const MS_PER_SECOND = 1000;
const HEART_INFO = 'Batimentos por minuto ao longo do treino. As zonas são faixas em % da sua FC máxima: Z1 é muito leve e Z5 é o esforço máximo.';

export function HeartRateSection({ samples, maxHeartRate, profileMaxHeartRate, durationSeconds }: HeartRateSectionProps): ReactElement | null {
  const { colors } = useTheme();
  if (samples.length === 0) return null;
  const max = maxHeartRate ?? sampleStats(samples)?.max ?? null;
  const rows: LabeledValue[] = max !== null ? [{ label: 'FC máxima', value: `${String(Math.round(max))} bpm` }] : [];
  const zones = profileMaxHeartRate !== null ? zoneShares(samples, profileMaxHeartRate) : [];
  const points = heartRateSeries(samples);

  return (
    <>
      <DetailSection title="Frequência cardíaca" icon={HeartPulse} info={HEART_INFO}>
        <AreaChart
          points={points}
          color={colors.chartHeartRate}
          formatY={(value) => String(Math.round(value))}
          formatX={(value) => formatElapsed(value * MS_PER_SECOND)}
          describe={(min, max, avg) => `Frequência cardíaca de ${String(Math.round(min))} a ${String(Math.round(max))} bpm, média ${String(Math.round(avg))}`}
        />
        <ValueRows rows={rows} />
      </DetailSection>
      {zones.length > 0 && profileMaxHeartRate !== null ? (
        <DetailSection title="Zonas de frequência cardíaca" icon={Activity} info={HEART_INFO}>
          <ZoneBars zones={zones} durationSeconds={durationSeconds} profileMaxHeartRate={profileMaxHeartRate} />
        </DetailSection>
      ) : null}
    </>
  );
}
