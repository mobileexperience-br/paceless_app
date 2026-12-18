import { advanceSplits, withPartialSplit, type Split } from '../splits.ts';
import { parseGarminActivity } from './garminActivity.ts';
import { isRecord, num, text } from './http.ts';
import type { ActivityDetails, DetailLap, DetailRoutePoint, DetailSample } from './types.ts';

const MAX_ROUTE_POINTS = 8000;
const MAX_SAMPLES = 20000;
const MAX_SPLITS = 1000;
const METERS_PER_KM = 1000;
const MAX_OFFSET_S = 172800;
const DETAIL_SUFFIX = '-detail';
const MAX_LAPS = 500;

interface RawSample {
  t: number;
  lat: number | null;
  lng: number | null;
  hr: number | null;
  speed: number | null;
  elevation: number | null;
  distance: number | null;
  cadence: number | null;
  power: number | null;
  temperature: number | null;
}

function inRange(value: number | null, min: number, max: number): number | null {
  return value !== null && value >= min && value <= max ? value : null;
}

function roundedInRange(value: number | null, min: number, max: number): number | null {
  return inRange(value === null ? null : Math.round(value), min, max);
}

export function stripDetailSuffix(value: string | null): string | null {
  if (value === null || !value.endsWith(DETAIL_SUFFIX)) return value;
  const stripped = value.slice(0, -DETAIL_SUFFIX.length);
  return stripped === '' ? null : stripped;
}

export function thinEvenly<T>(items: readonly T[], limit: number): T[] {
  if (items.length <= limit) return [...items];
  const step = (items.length - 1) / (limit - 1);
  return Array.from({ length: limit }, (_, index) => items[Math.round(index * step)] as T);
}

function rawSample(item: Record<string, unknown>): RawSample | null {
  const t = num(item['startTimeInSeconds']);
  if (t === null) return null;
  return {
    t,
    lat: num(item['latitudeInDegree']),
    lng: num(item['longitudeInDegree']),
    hr: num(item['heartRate']),
    speed: num(item['speedMetersPerSecond']),
    elevation: num(item['elevationInMeters']),
    distance: num(item['totalDistanceInMeters']),
    cadence: num(item['stepsPerMinute']) ?? num(item['runCadenceInStepsPerMinute']),
    power: num(item['powerInWatts']),
    temperature: num(item['airTemperatureCelcius']),
  };
}

function rawSamples(value: unknown): RawSample[] {
  const items: unknown[] = Array.isArray(value) ? value : [];
  return items
    .filter(isRecord)
    .flatMap((item) => rawSample(item) ?? [])
    .sort((a, b) => a.t - b.t);
}

export function detailRoute(samples: readonly RawSample[]): DetailRoutePoint[] {
  const points = samples.flatMap((sample) => {
    const latitude = inRange(sample.lat, -90, 90);
    const longitude = inRange(sample.lng, -180, 180);
    if (latitude === null || longitude === null) return [];
    if (latitude === 0 && longitude === 0) return [];
    return [{ latitude, longitude, timestamp: sample.t * 1000 }];
  });
  return thinEvenly(points, MAX_ROUTE_POINTS);
}

function toDetailSample(sample: RawSample, start: number): DetailSample | null {
  const offset = Math.round(sample.t - start);
  if (offset < 0 || offset > MAX_OFFSET_S) return null;
  const row: DetailSample = {
    t_offset_s: offset,
    hr_bpm: roundedInRange(sample.hr, 30, 230),
    speed_mps: inRange(sample.speed, 0, 20),
    elevation_m: inRange(sample.elevation, -500, 9000),
    distance_m: inRange(sample.distance, 0, 1000000),
    cadence_spm: roundedInRange(sample.cadence, 0, 300),
    power_w: roundedInRange(sample.power, 0, 3000),
    temperature_c: inRange(sample.temperature, -60, 70),
  };
  const values = [row.hr_bpm, row.speed_mps, row.elevation_m, row.distance_m, row.cadence_spm, row.power_w, row.temperature_c];
  return values.some((value) => value !== null) ? row : null;
}

export function detailSamples(samples: readonly RawSample[], start: number): DetailSample[] {
  const byOffset = new Map<number, DetailSample>();
  for (const sample of samples) {
    const row = toDetailSample(sample, start);
    if (row !== null) byOffset.set(row.t_offset_s, row);
  }
  const rows = [...byOffset.values()].sort((a, b) => a.t_offset_s - b.t_offset_s);
  return thinEvenly(rows, MAX_SAMPLES);
}

function cumulativeDistances(samples: readonly RawSample[]): { t: number; meters: number }[] {
  const useTotals = samples.some((sample) => sample.distance !== null);
  const points: { t: number; meters: number }[] = [];
  let meters = 0;
  let previous: RawSample | null = null;
  for (const sample of samples) {
    if (useTotals) {
      if (sample.distance === null) continue;
      meters = Math.max(meters, sample.distance);
    } else if (previous !== null && sample.speed !== null && sample.speed >= 0) {
      meters += sample.speed * (sample.t - previous.t);
    }
    previous = sample;
    points.push({ t: sample.t, meters });
  }
  return points;
}

export function detailSplits(samples: readonly RawSample[], start: number): Split[] {
  const points = cumulativeDistances(samples);
  const last = points.at(-1);
  if (last === undefined || last.meters <= 0) return [];
  let progress = { splits: [] as Split[], splitStartMs: start * 1000 };
  let previous = { t: start, meters: 0 };
  for (const point of points) {
    progress = advanceSplits(progress, previous.meters, point.meters, previous.t * 1000, point.t * 1000, METERS_PER_KM);
    previous = point;
  }
  return withPartialSplit(progress, last.meters, last.t * 1000, METERS_PER_KM).slice(0, MAX_SPLITS);
}

export function detailLaps(value: unknown, start: number): DetailLap[] {
  const items: unknown[] = Array.isArray(value) ? value : [];
  const offsets = items
    .filter(isRecord)
    .flatMap((item) => {
      const t = num(item['startTimeInSeconds']);
      if (t === null) return [];
      const offset = Math.round(t - start);
      return offset >= 0 && offset <= MAX_OFFSET_S ? [offset] : [];
    });
  return [...new Set(offsets)]
    .sort((a, b) => a - b)
    .slice(0, MAX_LAPS)
    .map((offset, index) => ({ index: index + 1, start_offset_s: offset }));
}

export function parseGarminDetails(item: Record<string, unknown>): ActivityDetails | null {
  const externalId = text(item['activityId']) ?? stripDetailSuffix(text(item['summaryId']));
  if (externalId === null) return null;
  const summary = isRecord(item['summary']) ? item['summary'] : {};
  const activity = parseGarminActivity({ ...summary, activityId: externalId });
  const samples = rawSamples(item['samples']);
  const start = num(summary['startTimeInSeconds']) ?? samples[0]?.t ?? null;
  if (start === null) return { externalId, activity, route: [], splits: [], samples: [], laps: [] };
  return {
    externalId,
    activity,
    route: detailRoute(samples),
    splits: detailSplits(samples, start),
    samples: detailSamples(samples, start),
    laps: detailLaps(item['laps'], start),
  };
}
