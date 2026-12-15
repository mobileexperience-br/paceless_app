import { haversineMeters, type RoutePoint } from '@/lib/geo';
import { zoneBounds, zoneFor, type HeartRateZone } from '@/lib/heartRate/heartRateZones.ts';
import type { HeartRateSample } from '@/lib/heartRate/heartRateStats.ts';
import type { Split } from '@/lib/splits';
import { MAX_SEGMENT_GAP_MS, routeProgress, splitEndOffsets } from './splitTiming.ts';

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ZoneShare {
  zone: HeartRateZone;
  share: number;
  minBpm: number;
  maxBpm: number | null;
}

const METERS_PER_KM = 1000;
const MS_PER_SECOND = 1000;
const MIN_BUCKET_METERS = 100;
const TARGET_POINTS = 60;
const SLOWEST_PACE_SECONDS = 1800;
const BAR_FLOOR = 0.25;
const ZONES: readonly HeartRateZone[] = [1, 2, 3, 4, 5];

export function splitPace(split: Split): number {
  return split.seconds / (split.meters / METERS_PER_KM);
}

export function fastestSplitPace(splits: readonly Split[], fullMeters: number): number | null {
  const full = splits.filter((split) => split.meters >= fullMeters);
  if (full.length === 0) return null;
  return Math.min(...full.map(splitPace));
}

export function splitBarShares(splits: readonly Split[], fullMeters: number): (number | null)[] {
  const paces = splits.filter((split) => split.meters >= fullMeters).map(splitPace);
  if (paces.length === 0) return splits.map(() => null);
  const fastest = Math.min(...paces);
  const span = Math.max(...paces) - fastest;
  return splits.map((split) => {
    if (split.meters < fullMeters) return null;
    if (span === 0) return 1;
    return BAR_FLOOR + (1 - BAR_FLOOR) * ((fastest + span - splitPace(split)) / span);
  });
}

export function elapsedSeconds(startedAt: Date, endedAt: Date | null): number | null {
  if (endedAt === null) return null;
  const seconds = Math.round((endedAt.getTime() - startedAt.getTime()) / MS_PER_SECOND);
  return seconds > 0 ? seconds : null;
}

export function paceSeries(route: readonly RoutePoint[], totalMeters: number): ChartPoint[] {
  const routeMeters = routeProgress(route).at(-1)?.meters ?? 0;
  const scale = routeMeters > 0 && totalMeters > 0 ? totalMeters / routeMeters : 1;
  const bucketMeters = Math.max(MIN_BUCKET_METERS, totalMeters / TARGET_POINTS) / scale;
  const points: ChartPoint[] = [];
  let covered = 0;
  let bucketDistance = 0;
  let bucketMs = 0;
  for (let index = 1; index < route.length; index += 1) {
    const previous = route[index - 1];
    const current = route[index];
    if (!previous || !current) continue;
    const gap = current.timestamp - previous.timestamp;
    if (gap <= 0 || gap > MAX_SEGMENT_GAP_MS) continue;
    bucketDistance += haversineMeters(previous, current);
    bucketMs += gap;
    if (bucketDistance < bucketMeters) continue;
    covered += bucketDistance;
    const pace = bucketMs / MS_PER_SECOND / (bucketDistance / METERS_PER_KM);
    if (pace <= SLOWEST_PACE_SECONDS) points.push({ x: Math.min(covered * scale, totalMeters), y: pace });
    bucketDistance = 0;
    bucketMs = 0;
  }
  return points;
}

export function heartRateSeries(samples: readonly HeartRateSample[]): ChartPoint[] {
  const size = Math.max(1, Math.ceil(samples.length / TARGET_POINTS));
  const points: ChartPoint[] = [];
  for (let start = 0; start < samples.length; start += size) {
    const chunk = samples.slice(start, start + size);
    const total = chunk.reduce((sum, sample) => sum + sample.bpm, 0);
    const last = chunk.at(-1);
    if (last) points.push({ x: last.tOffsetS, y: Math.round(total / chunk.length) });
  }
  return points;
}

export function zoneShares(samples: readonly HeartRateSample[], maxHeartRate: number): ZoneShare[] {
  const counts: Record<HeartRateZone, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const sample of samples) counts[zoneFor(sample.bpm, maxHeartRate)] += 1;
  const bounds: readonly number[] = zoneBounds;
  return ZONES.map((zone) => {
    const lower = zone === 1 ? undefined : bounds[zone - 1];
    const upper = bounds[zone];
    return {
      zone,
      share: samples.length > 0 ? counts[zone] / samples.length : 0,
      minBpm: lower === undefined ? 0 : Math.round(lower * maxHeartRate),
      maxBpm: upper === undefined ? null : Math.round(upper * maxHeartRate) - 1,
    };
  });
}

export function heartRateBySplit(
  splits: readonly Split[],
  samples: readonly HeartRateSample[],
  route: readonly RoutePoint[],
  startedAtMs: number,
): (number | null)[] {
  const ends = splitEndOffsets(splits, route, startedAtMs);
  let start = Number.NEGATIVE_INFINITY;
  return ends.map((end) => {
    const inside = samples.filter((sample) => sample.tOffsetS >= start && sample.tOffsetS < end);
    start = end;
    if (inside.length === 0) return null;
    return Math.round(inside.reduce((sum, sample) => sum + sample.bpm, 0) / inside.length);
  });
}

export function sampleStats(samples: readonly HeartRateSample[]): { avg: number; max: number } | null {
  if (samples.length === 0) return null;
  const total = samples.reduce((sum, sample) => sum + sample.bpm, 0);
  return { avg: Math.round(total / samples.length), max: Math.max(...samples.map((sample) => sample.bpm)) };
}
