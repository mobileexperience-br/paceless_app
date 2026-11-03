import type { Stat } from '@/components';
import type { RunTracker } from '@/hooks/useRunTracker';
import { distanceLabel, formatDistanceStat, formatPaceForUnit, paceLabel } from '@/lib/units';
import type { DistanceUnit } from '@/types/preferences';

const EMPTY_VALUE = '—';

export function withUnit(value: string, unit: string): string {
  return value === EMPTY_VALUE ? value : `${value} ${unit}`;
}

export function paceValue(secondsPerKm: number | null, unit: DistanceUnit): string {
  return withUnit(formatPaceForUnit(secondsPerKm, unit), paceLabel(unit));
}

function metricStat(value: string, unit: string, label: string): Stat {
  return value === EMPTY_VALUE ? { value, label } : { value, unit, label };
}

export function buildWorkoutStats(tracker: RunTracker, unit: DistanceUnit): Stat[] {
  const tracking = tracker.permission === 'granted';
  return [
    metricStat(formatDistanceStat(tracking ? tracker.distanceMeters : null, unit), distanceLabel(unit), 'Distância'),
    metricStat(formatPaceForUnit(tracker.currentPaceSecondsPerKm, unit), paceLabel(unit), 'Ritmo'),
    metricStat(formatPaceForUnit(tracker.averagePaceSecondsPerKm, unit), paceLabel(unit), 'Ritmo médio'),
  ];
}
