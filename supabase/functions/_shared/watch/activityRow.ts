import type { ActivityMetrics, NormalizedActivity, WatchProviderId } from './types.ts';

const MIN_HEART_RATE = 20;
const MAX_HEART_RATE = 250;
const MAX_DURATION_SECONDS = 86400;
const MAX_DISTANCE_METERS = 1000000;
const MAX_SPEED_METERS_PER_SECOND = 12;
const MAX_DISTANCE_WITHOUT_DURATION_METERS = 50;
const MIN_STARTED_AT_MS = Date.UTC(2000, 0, 1);
const MS_PER_DAY = 86400000;
const MAX_SOURCE_NAME_LENGTH = 80;
const MIN_PACE_SECONDS_PER_KM = 60;
const MAX_PACE_SECONDS_PER_KM = 3600;

export interface WatchMetricColumns {
  calories_kcal: number | null;
  steps: number | null;
  avg_cadence_spm: number | null;
  max_cadence_spm: number | null;
  max_speed_mps: number | null;
  elevation_gain_m: number | null;
  elevation_loss_m: number | null;
}

export interface WatchActivityRow extends WatchMetricColumns {
  user_id: string;
  type: 'run' | 'walk';
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  distance_meters: number;
  avg_pace_seconds_per_km: number | null;
  route: null;
  splits: null;
  user_plan_workout_id: null;
  source: WatchProviderId;
  external_id: string;
  source_name: string | null;
  avg_heart_rate: number | null;
  max_heart_rate: number | null;
}

function heartRateOrNull(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= MIN_HEART_RATE && rounded <= MAX_HEART_RATE ? rounded : null;
}

function speedWithinLimit(distance: number, duration: number): boolean {
  if (duration === 0) return distance <= MAX_DISTANCE_WITHOUT_DURATION_METERS;
  return Math.trunc(distance / duration) <= MAX_SPEED_METERS_PER_SECOND;
}

function paceOrNull(distance: number, duration: number): number | null {
  if (distance <= 0 || duration <= 0) return null;
  const pace = duration / (distance / 1000);
  return pace >= MIN_PACE_SECONDS_PER_KM && pace <= MAX_PACE_SECONDS_PER_KM ? pace : null;
}

function sourceNameOrNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed.slice(0, MAX_SOURCE_NAME_LENGTH);
}

function boundedOrNull(value: number | null | undefined, min: number, max: number, round: boolean): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const result = round ? Math.round(value) : value;
  return result >= min && result <= max ? result : null;
}

export function metricColumns(metrics: ActivityMetrics | undefined): WatchMetricColumns {
  return {
    calories_kcal: boundedOrNull(metrics?.caloriesKcal, 0, 20000, true),
    steps: boundedOrNull(metrics?.steps, 0, 500000, true),
    avg_cadence_spm: boundedOrNull(metrics?.avgCadenceSpm, 0, 300, false),
    max_cadence_spm: boundedOrNull(metrics?.maxCadenceSpm, 0, 300, false),
    max_speed_mps: boundedOrNull(metrics?.maxSpeedMps, 0, 20, false),
    elevation_gain_m: boundedOrNull(metrics?.elevationGainM, 0, 20000, false),
    elevation_loss_m: boundedOrNull(metrics?.elevationLossM, 0, 20000, false),
  };
}

export function endedAt(activity: NormalizedActivity): Date {
  const duration = Math.max(0, Math.round(activity.durationSeconds));
  return new Date(activity.startedAt.getTime() + duration * 1000);
}

export function isStorableActivity(activity: NormalizedActivity, now: Date = new Date()): boolean {
  const duration = Math.max(0, Math.round(activity.durationSeconds));
  const distance = Math.max(0, Math.round(activity.distanceMeters));
  const startedMs = activity.startedAt.getTime();
  const avg = heartRateOrNull(activity.avgHeartRate);
  const max = heartRateOrNull(activity.maxHeartRate);
  return (
    activity.externalId !== '' &&
    Number.isFinite(startedMs) &&
    startedMs >= MIN_STARTED_AT_MS &&
    startedMs + duration * 1000 <= now.getTime() + MS_PER_DAY &&
    duration <= MAX_DURATION_SECONDS &&
    distance <= MAX_DISTANCE_METERS &&
    speedWithinLimit(distance, duration) &&
    (avg === null || max === null || avg <= max)
  );
}

export function toActivityRow(
  activity: NormalizedActivity,
  provider: WatchProviderId,
  userId: string,
): WatchActivityRow {
  const duration = Math.max(0, Math.round(activity.durationSeconds));
  const distance = Math.max(0, Math.round(activity.distanceMeters));
  return {
    user_id: userId,
    type: activity.type,
    started_at: activity.startedAt.toISOString(),
    ended_at: endedAt(activity).toISOString(),
    duration_seconds: duration,
    distance_meters: distance,
    avg_pace_seconds_per_km: paceOrNull(distance, duration),
    route: null,
    splits: null,
    user_plan_workout_id: null,
    source: provider,
    external_id: activity.externalId,
    source_name: sourceNameOrNull(activity.sourceName),
    avg_heart_rate: heartRateOrNull(activity.avgHeartRate),
    max_heart_rate: heartRateOrNull(activity.maxHeartRate),
    ...metricColumns(activity.metrics),
  };
}
