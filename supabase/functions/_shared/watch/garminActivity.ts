import { num, text } from './http.ts';
import type { ActivityMetrics, NormalizedActivity } from './types.ts';

const RUN_TYPES = new Set(['RUNNING', 'TRAIL_RUNNING', 'TREADMILL_RUNNING', 'INDOOR_RUNNING', 'TRACK_RUNNING', 'VIRTUAL_RUN']);
const WALK_TYPES = new Set(['WALKING', 'CASUAL_WALKING', 'SPEED_WALKING']);

export function garminActivityType(value: unknown): 'run' | 'walk' | null {
  const type = typeof value === 'string' ? value.toUpperCase() : '';
  if (RUN_TYPES.has(type)) return 'run';
  if (WALK_TYPES.has(type)) return 'walk';
  return null;
}

function garminMetrics(item: Record<string, unknown>): ActivityMetrics {
  return {
    caloriesKcal: num(item['activeKilocalories']),
    steps: num(item['steps']),
    avgCadenceSpm: num(item['averageRunCadenceInStepsPerMinute']),
    maxCadenceSpm: num(item['maxRunCadenceInStepsPerMinute']),
    maxSpeedMps: num(item['maxSpeedInMetersPerSecond']),
    elevationGainM: num(item['totalElevationGainInMeters']),
    elevationLossM: num(item['totalElevationLossInMeters']),
  };
}

export function parseGarminActivity(item: Record<string, unknown>): NormalizedActivity | null {
  const type = garminActivityType(item['activityType']);
  const externalId = text(item['activityId']) ?? text(item['summaryId']);
  const start = num(item['startTimeInSeconds']);
  if (type === null || externalId === null || start === null) return null;
  return {
    externalId,
    type,
    startedAt: new Date(start * 1000),
    durationSeconds: num(item['durationInSeconds']) ?? 0,
    distanceMeters: num(item['distanceInMeters']) ?? 0,
    avgHeartRate: num(item['averageHeartRateInBeatsPerMinute']),
    maxHeartRate: num(item['maxHeartRateInBeatsPerMinute']),
    sourceName: text(item['deviceName']),
    metrics: garminMetrics(item),
  };
}
