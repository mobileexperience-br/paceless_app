import { randomUUID } from 'expo-crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isRecord } from '@/lib/activities';
import { isQuotaError } from '@/lib/activityOutcome';
import { filterNewWorkouts, type Span } from '@/lib/healthDedupe';
import { isRejected, loadRejectedKeys, rememberRejected } from '@/lib/healthRejected';
import { notifyActivitiesChanged } from '@/lib/activityQueue';
import { paceSecondsPerKm } from '@/lib/geo';
import { storablePace } from '@/lib/trackProcessor';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import type { HealthProvider, ImportedWorkout } from '@/types/healthHub';

export const IMPORT_WINDOW_DAYS = 30;
export const MAX_IMPORT_ROWS = 100;

const MS_PER_DAY = 86400000;
const MIN_HEART_RATE = 20;
const MAX_HEART_RATE = 250;
const MAX_DURATION_SECONDS = 86400;
const MAX_DISTANCE_METERS = 1000000;
const MAX_SPEED_METERS_PER_SECOND = 12;
const MAX_DISTANCE_WITHOUT_DURATION_METERS = 50;
const DURATION_TOLERANCE_SECONDS = 60;
const MIN_STARTED_AT_MS = Date.UTC(2000, 0, 1);
const CHECK_VIOLATION = '23514';
const UPSERT_CONFLICT = 'user_id,source,external_id';
const UPSERT_OPTIONS = { onConflict: UPSERT_CONFLICT, ignoreDuplicates: true } as const;

export interface ImportedActivityRow {
  id: string;
  user_id: string;
  type: ImportedWorkout['type'];
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  distance_meters: number;
  avg_pace_seconds_per_km: number | null;
  route: null;
  splits: null;
  user_plan_workout_id: null;
  source: HealthProvider;
  external_id: string;
  source_name: string | null;
  avg_heart_rate: number | null;
  max_heart_rate: number | null;
}

export function importWindowStart(now: Date): Date {
  return new Date(now.getTime() - IMPORT_WINDOW_DAYS * MS_PER_DAY);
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

export function isStorableWorkout(workout: ImportedWorkout): boolean {
  const duration = Math.max(0, Math.round(workout.durationSeconds));
  const distance = Math.max(0, Math.round(workout.distanceMeters));
  const startedMs = workout.startedAt.getTime();
  const endedMs = workout.endedAt.getTime();
  const avgHeart = heartRateOrNull(workout.avgHeartRate);
  const maxHeart = heartRateOrNull(workout.maxHeartRate);
  return (
    duration <= MAX_DURATION_SECONDS &&
    distance <= MAX_DISTANCE_METERS &&
    speedWithinLimit(distance, duration) &&
    endedMs >= startedMs &&
    startedMs >= MIN_STARTED_AT_MS &&
    endedMs <= Date.now() + MS_PER_DAY &&
    duration <= (endedMs - startedMs) / 1000 + DURATION_TOLERANCE_SECONDS &&
    (avgHeart === null || maxHeart === null || avgHeart <= maxHeart)
  );
}

export function toActivityRow(
  workout: ImportedWorkout,
  provider: HealthProvider,
  userId: string,
): ImportedActivityRow {
  const duration = Math.max(0, Math.round(workout.durationSeconds));
  const distance = Math.max(0, Math.round(workout.distanceMeters));
  return {
    id: randomUUID(),
    user_id: userId,
    type: workout.type,
    started_at: workout.startedAt.toISOString(),
    ended_at: workout.endedAt.toISOString(),
    duration_seconds: duration,
    distance_meters: distance,
    avg_pace_seconds_per_km: storablePace(distance > 0 ? paceSecondsPerKm(distance, duration) : null),
    route: null,
    splits: null,
    user_plan_workout_id: null,
    source: provider,
    external_id: workout.externalId,
    source_name: workout.sourceName,
    avg_heart_rate: heartRateOrNull(workout.avgHeartRate),
    max_heart_rate: heartRateOrNull(workout.maxHeartRate),
  };
}

function parseOwnSpans(rows: unknown): Span[] {
  if (!Array.isArray(rows)) return [];
  const items: unknown[] = rows;
  const spans: Span[] = [];
  for (const row of items) {
    if (!isRecord(row)) continue;
    const start = row['started_at'];
    const end = row['ended_at'];
    if (typeof start !== 'string' || typeof end !== 'string') continue;
    spans.push({ start: new Date(start), end: new Date(end) });
  }
  return spans;
}

function rowCount(data: unknown): number {
  return Array.isArray(data) ? data.length : 0;
}

export interface ImportResult {
  imported: number;
  partial: boolean;
}

interface SingleOutcome {
  imported: number;
  failed: boolean;
  transient: boolean;
}

async function upsertSingle(client: SupabaseClient, row: ImportedActivityRow, userId: string): Promise<SingleOutcome> {
  try {
    const single = await withTimeout(client.from('activities').upsert([row], UPSERT_OPTIONS).select('id'));
    if (single.error === null) return { imported: rowCount(single.data), failed: false, transient: false };
    const rejected = single.error.code === CHECK_VIOLATION;
    if (rejected) await rememberRejected(userId, row.source, row.external_id);
    return { imported: 0, failed: true, transient: !rejected };
  } catch {
    return { imported: 0, failed: true, transient: true };
  }
}

async function upsertRows(client: SupabaseClient, rows: ImportedActivityRow[], userId: string): Promise<ImportResult> {
  const batch = await withTimeout(client.from('activities').upsert(rows, UPSERT_OPTIONS).select('id'));
  if (batch.error === null) return { imported: rowCount(batch.data), partial: false };
  if (isQuotaError(batch.error)) return { imported: 0, partial: true };
  let imported = 0;
  let failed = 0;
  for (const row of rows) {
    const outcome = await upsertSingle(client, row, userId);
    imported += outcome.imported;
    if (outcome.failed) failed += 1;
    if (outcome.transient) {
      if (imported === 0) throw new Error(batch.error.message);
      return { imported, partial: true };
    }
  }
  if (failed === rows.length) throw new Error(batch.error.message);
  return { imported, partial: failed > 0 };
}

export async function importWorkouts(
  provider: HealthProvider,
  userId: string,
  workouts: ImportedWorkout[],
): Promise<ImportResult> {
  if (!supabase) throw new Error('Serviço não configurado.');
  const windowStart = importWindowStart(new Date()).toISOString();
  const own = await withTimeout(
    supabase
      .from('activities')
      .select('started_at,ended_at')
      .in('source', ['paceless', 'garmin', 'polar', 'coros'])
      .gte('started_at', windowStart),
  );
  if (own.error) throw new Error(own.error.message);
  const rejected = await loadRejectedKeys(userId);
  const candidates = filterNewWorkouts(workouts, parseOwnSpans(own.data))
    .filter(isStorableWorkout)
    .filter((workout) => !isRejected(rejected, provider, workout.externalId))
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  const fresh = candidates.slice(0, MAX_IMPORT_ROWS);
  const truncated = candidates.length > fresh.length;
  if (fresh.length === 0) {
    notifyActivitiesChanged();
    return { imported: 0, partial: false };
  }
  const rows = fresh.map((workout) => toActivityRow(workout, provider, userId));
  const result = await upsertRows(supabase, rows, userId);
  notifyActivitiesChanged();
  return { imported: result.imported, partial: result.partial || truncated };
}
