import { isRecord } from '@/lib/activities';
import type { HeartRateSample } from '@/lib/heartRate/heartRateStats.ts';
import type { ChartPoint } from './derive.ts';

export interface ActivitySample {
  tOffsetS: number;
  hrBpm: number | null;
  speedMps: number | null;
  elevationM: number | null;
  distanceM: number | null;
  cadenceSpm: number | null;
  powerW: number | null;
  temperatureC: number | null;
}

export const activitySampleSelect = 't_offset_s,hr_bpm,speed_mps,elevation_m,distance_m,cadence_spm,power_w,temperature_c';

const TARGET_POINTS = 60;
const METERS_PER_KM = 1000;
const MIN_BUCKET_METERS = 100;
const MOVING_SPEED_MPS = 0.5;
const MAX_GAP_S = 30;
const FASTEST_PACE_SECONDS = 120;
const SLOWEST_PACE_SECONDS = 1800;
const ELEVATION_THRESHOLD_M = 3;

function num(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function positive(value: unknown): number | null {
  const parsed = num(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function nonNegative(value: unknown): number | null {
  const parsed = num(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}

export function parseActivitySamples(value: unknown): ActivitySample[] {
  if (!Array.isArray(value)) return [];
  const rows: unknown[] = value;
  const samples: ActivitySample[] = [];
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const tOffsetS = num(row['t_offset_s']);
    if (tOffsetS === null) continue;
    samples.push({
      tOffsetS,
      hrBpm: positive(row['hr_bpm']),
      speedMps: nonNegative(row['speed_mps']),
      elevationM: num(row['elevation_m']),
      distanceM: nonNegative(row['distance_m']),
      cadenceSpm: positive(row['cadence_spm']),
      powerW: nonNegative(row['power_w']),
      temperatureC: num(row['temperature_c']),
    });
  }
  return samples.sort((a, b) => a.tOffsetS - b.tOffsetS);
}

export function heartRateSamples(samples: readonly ActivitySample[]): HeartRateSample[] {
  const result: HeartRateSample[] = [];
  for (const sample of samples) if (sample.hrBpm !== null) result.push({ tOffsetS: sample.tOffsetS, bpm: sample.hrBpm });
  return result;
}

interface Progress {
  t: number;
  meters: number;
  speed: number;
}

function progressOf(samples: readonly ActivitySample[]): Progress[] {
  const useTotals = samples.some((sample) => sample.distanceM !== null);
  const result: Progress[] = [];
  let meters = 0;
  let previous: ActivitySample | null = null;
  for (const sample of samples) {
    if (sample.speedMps === null) continue;
    if (useTotals) {
      if (sample.distanceM === null) continue;
      meters = Math.max(meters, sample.distanceM);
    } else if (previous !== null) {
      meters += sample.speedMps * (sample.tOffsetS - previous.tOffsetS);
    }
    previous = sample;
    result.push({ t: sample.tOffsetS, meters, speed: sample.speedMps });
  }
  return result;
}

export function samplePaceSeries(samples: readonly ActivitySample[], totalMeters: number): ChartPoint[] {
  const progress = progressOf(samples);
  const lastMeters = progress.at(-1)?.meters ?? 0;
  if (lastMeters <= 0) return [];
  const bucketMeters = Math.max(MIN_BUCKET_METERS, Math.max(totalMeters, lastMeters) / TARGET_POINTS);
  const points: ChartPoint[] = [];
  let bucketDistance = 0;
  let bucketSeconds = 0;
  for (let index = 1; index < progress.length; index += 1) {
    const previous = progress[index - 1];
    const current = progress[index];
    if (!previous || !current) continue;
    const seconds = current.t - previous.t;
    const meters = current.meters - previous.meters;
    if (seconds <= 0 || seconds > MAX_GAP_S || current.speed < MOVING_SPEED_MPS || meters <= 0) continue;
    bucketDistance += meters;
    bucketSeconds += seconds;
    if (bucketDistance < bucketMeters) continue;
    const pace = bucketSeconds / (bucketDistance / METERS_PER_KM);
    if (pace >= FASTEST_PACE_SECONDS && pace <= SLOWEST_PACE_SECONDS) points.push({ x: current.meters, y: pace });
    bucketDistance = 0;
    bucketSeconds = 0;
  }
  return points;
}

function downsample(points: readonly ChartPoint[]): ChartPoint[] {
  const size = Math.max(1, Math.ceil(points.length / TARGET_POINTS));
  const result: ChartPoint[] = [];
  for (let start = 0; start < points.length; start += size) {
    const chunk = points.slice(start, start + size);
    const last = chunk.at(-1);
    if (last) result.push({ x: last.x, y: chunk.reduce((sum, point) => sum + point.y, 0) / chunk.length });
  }
  return result;
}

export function elevationSeries(samples: readonly ActivitySample[]): ChartPoint[] {
  const progress = new Map(progressOf(samples).map((item) => [item.t, item.meters]));
  const useDistance = progress.size > 0;
  const points: ChartPoint[] = [];
  for (const sample of samples) {
    if (sample.elevationM === null) continue;
    const x = useDistance ? progress.get(sample.tOffsetS) : sample.tOffsetS;
    if (x !== undefined) points.push({ x, y: sample.elevationM });
  }
  return downsample(points);
}

export interface ElevationStats {
  ascent: number;
  descent: number;
  max: number;
  min: number;
}

export function elevationStats(samples: readonly ActivitySample[], threshold = ELEVATION_THRESHOLD_M): ElevationStats | null {
  const values = samples.map((sample) => sample.elevationM).filter((value): value is number => value !== null);
  const first = values[0];
  if (first === undefined) return null;
  let reference = first;
  let ascent = 0;
  let descent = 0;
  for (const value of values) {
    const delta = value - reference;
    if (delta >= threshold) ascent += delta;
    if (-delta >= threshold) descent -= delta;
    if (Math.abs(delta) >= threshold) reference = value;
  }
  return { ascent: Math.round(ascent), descent: Math.round(descent), max: Math.max(...values), min: Math.min(...values) };
}

function cadenceValues(samples: readonly ActivitySample[], perLeg: boolean): { t: number; spm: number }[] {
  const factor = perLeg ? 2 : 1;
  const result: { t: number; spm: number }[] = [];
  for (const sample of samples) {
    const moving = sample.speedMps === null || sample.speedMps >= MOVING_SPEED_MPS;
    if (sample.cadenceSpm !== null && moving) result.push({ t: sample.tOffsetS, spm: sample.cadenceSpm * factor });
  }
  return result;
}

export function cadenceSeries(samples: readonly ActivitySample[], perLeg: boolean): ChartPoint[] {
  return downsample(cadenceValues(samples, perLeg).map((item) => ({ x: item.t, y: item.spm })));
}

export function cadenceStats(samples: readonly ActivitySample[], perLeg: boolean): { avg: number; max: number } | null {
  const values = cadenceValues(samples, perLeg).map((item) => item.spm);
  if (values.length === 0) return null;
  return { avg: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length), max: Math.max(...values) };
}
