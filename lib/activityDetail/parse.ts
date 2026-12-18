import {
  activityLabels,
  isActivitySource,
  isActivityType,
  isPerceivedEffort,
  isRecord,
  type ActivityDraft,
  type ActivityType,
  type PerceivedEffort,
} from '@/lib/activities';
import type { RoutePoint } from '@/lib/geo';
import type { Split } from '@/lib/splits';
import type { HeartRateSample } from '@/lib/heartRate/heartRateStats.ts';
import type { ActivitySource } from '@/types/healthHub';

export interface ActivityDetail {
  id: string;
  type: ActivityType;
  title: string;
  startedAt: Date;
  endedAt: Date | null;
  durationSeconds: number;
  distanceMeters: number;
  avgPaceSecondsPerKm: number | null;
  route: RoutePoint[];
  splits: Split[];
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  perceivedEffort: PerceivedEffort | null;
  source: ActivitySource;
  sourceName: string | null;
  caloriesKcal: number | null;
  steps: number | null;
  avgCadenceSpm: number | null;
  maxCadenceSpm: number | null;
  maxSpeedMps: number | null;
  elevationGainM: number | null;
  elevationLossM: number | null;
  laps: ActivityLap[];
}

export interface ActivityLap {
  index: number;
  startOffsetS: number;
}

export const activityDetailSelect =
  'id,type,started_at,ended_at,duration_seconds,distance_meters,avg_pace_seconds_per_km,route,splits,avg_heart_rate,max_heart_rate,perceived_effort,source,source_name,calories_kcal,steps,avg_cadence_spm,max_cadence_spm,max_speed_mps,elevation_gain_m,elevation_loss_m,laps,user_plan_workout:user_plan_workouts!user_plan_workout_id(plan_workouts(title))';

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function positive(value: unknown): number | null {
  const parsed = toNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function toDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) return [];
  const items: unknown[] = value;
  return items;
}

export function parseRoute(value: unknown): RoutePoint[] {
  return list(value)
    .filter(isRecord)
    .map((point) => ({
      latitude: toNumber(point['latitude']),
      longitude: toNumber(point['longitude']),
      timestamp: toNumber(point['timestamp']),
    }))
    .filter((point): point is RoutePoint => point.latitude !== null && point.longitude !== null && point.timestamp !== null);
}

export function parseSplits(value: unknown): Split[] {
  return list(value)
    .filter(isRecord)
    .map((split) => ({
      index: toNumber(split['index']),
      meters: positive(split['meters']),
      seconds: positive(split['seconds']),
    }))
    .filter((split): split is Split => split.index !== null && split.meters !== null && split.seconds !== null);
}

function nonNegative(value: unknown): number | null {
  const parsed = toNumber(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}

export function parseLaps(value: unknown): ActivityLap[] {
  return list(value)
    .filter(isRecord)
    .map((lap) => ({ index: toNumber(lap['index']), startOffsetS: nonNegative(lap['start_offset_s']) }))
    .filter((lap): lap is ActivityLap => lap.index !== null && lap.startOffsetS !== null)
    .sort((a, b) => a.startOffsetS - b.startOffsetS);
}

export function parseSamples(value: unknown): HeartRateSample[] {
  return list(value)
    .filter(isRecord)
    .map((row) => ({ tOffsetS: toNumber(row['t_offset_s']), bpm: positive(row['hr_bpm']) }))
    .filter((sample): sample is HeartRateSample => sample.tOffsetS !== null && sample.bpm !== null)
    .sort((a, b) => a.tOffsetS - b.tOffsetS);
}

function sessionTitleOf(row: Record<string, unknown>): string | null {
  const link = row['user_plan_workout'];
  if (!isRecord(link)) return null;
  const workout = link['plan_workouts'];
  return isRecord(workout) ? text(workout['title']) : null;
}

export function parseActivityDetail(row: unknown): ActivityDetail | null {
  if (!isRecord(row)) return null;
  const { id, type } = row;
  const source: unknown = row['source'] ?? 'paceless';
  const startedAt = toDate(row['started_at']);
  const duration = toNumber(row['duration_seconds']);
  const distance = toNumber(row['distance_meters']);
  if (typeof id !== 'string' || !isActivityType(type) || !isActivitySource(source)) return null;
  if (startedAt === null || duration === null || distance === null) return null;
  const effort = row['perceived_effort'];
  return {
    id,
    type,
    title: sessionTitleOf(row) ?? activityLabels[type],
    startedAt,
    endedAt: toDate(row['ended_at']),
    durationSeconds: duration,
    distanceMeters: distance,
    avgPaceSecondsPerKm: positive(row['avg_pace_seconds_per_km']),
    route: parseRoute(row['route']),
    splits: parseSplits(row['splits']),
    avgHeartRate: positive(row['avg_heart_rate']),
    maxHeartRate: positive(row['max_heart_rate']),
    perceivedEffort: isPerceivedEffort(effort) ? effort : null,
    source,
    sourceName: text(row['source_name']),
    caloriesKcal: positive(row['calories_kcal']),
    steps: positive(row['steps']),
    avgCadenceSpm: positive(row['avg_cadence_spm']),
    maxCadenceSpm: positive(row['max_cadence_spm']),
    maxSpeedMps: positive(row['max_speed_mps']),
    elevationGainM: nonNegative(row['elevation_gain_m']),
    elevationLossM: nonNegative(row['elevation_loss_m']),
    laps: parseLaps(row['laps']),
  };
}

export function draftToDetail(draft: ActivityDraft): ActivityDetail | null {
  const detail = parseActivityDetail({ ...draft, source: 'paceless' });
  if (detail === null) return null;
  return { ...detail, title: draft.session_title ?? detail.title };
}
