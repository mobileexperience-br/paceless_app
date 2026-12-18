import { isMovingSegment, mean, trackOf } from './track.ts';
import type { ActivitySample } from './samples.ts';

const METERS_PER_KM = 1000;
const GRADE_CHUNK_M = 25;
const MAX_GRADE = 0.45;
const FLAT_COST = 3.6;

export interface KmSegment {
  index: number;
  meters: number;
  movingSeconds: number;
  avgHeartRate: number | null;
  avgCadence: number | null;
  gapSecondsPerKm: number | null;
}

interface Bucket {
  meters: number;
  seconds: number;
  hr: number[];
  cadence: number[];
  equivalentMeters: number;
  chunkMeters: number;
  chunkRise: number;
  hasElevation: boolean;
}

export function minettiCost(grade: number): number {
  const i = Math.min(MAX_GRADE, Math.max(-MAX_GRADE, grade));
  return 155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + FLAT_COST;
}

function emptyBucket(): Bucket {
  return { meters: 0, seconds: 0, hr: [], cadence: [], equivalentMeters: 0, chunkMeters: 0, chunkRise: 0, hasElevation: false };
}

function flushChunk(bucket: Bucket): void {
  if (bucket.chunkMeters <= 0) return;
  bucket.equivalentMeters += (bucket.chunkMeters * minettiCost(bucket.chunkRise / bucket.chunkMeters)) / FLAT_COST;
  bucket.chunkMeters = 0;
  bucket.chunkRise = 0;
}

function toSegment(index: number, bucket: Bucket): KmSegment {
  flushChunk(bucket);
  const gap = bucket.hasElevation && bucket.equivalentMeters > 0 ? bucket.seconds / (bucket.equivalentMeters / METERS_PER_KM) : null;
  const hr = mean(bucket.hr);
  const cadence = mean(bucket.cadence);
  return {
    index,
    meters: Math.round(bucket.meters),
    movingSeconds: bucket.seconds,
    avgHeartRate: hr === null ? null : Math.round(hr),
    avgCadence: cadence === null ? null : Math.round(cadence),
    gapSecondsPerKm: gap === null ? null : Math.round(gap),
  };
}

export function kmSegments(samples: readonly ActivitySample[]): KmSegment[] | null {
  const track = trackOf(samples);
  const buckets = new Map<number, Bucket>();
  for (let index = 1; index < track.length; index += 1) {
    const previous = track[index - 1];
    const current = track[index];
    if (!previous || !current || !isMovingSegment(previous, current)) continue;
    const meters = current.meters - previous.meters;
    if (meters <= 0) continue;
    const km = Math.floor(previous.meters / METERS_PER_KM) + 1;
    const bucket = buckets.get(km) ?? emptyBucket();
    buckets.set(km, bucket);
    bucket.meters += meters;
    bucket.seconds += current.t - previous.t;
    if (current.hr !== null) bucket.hr.push(current.hr);
    if (current.cadence !== null) bucket.cadence.push(current.cadence);
    if (previous.elevation !== null && current.elevation !== null) {
      bucket.hasElevation = true;
      bucket.chunkMeters += meters;
      bucket.chunkRise += current.elevation - previous.elevation;
      if (bucket.chunkMeters >= GRADE_CHUNK_M) flushChunk(bucket);
    } else {
      bucket.equivalentMeters += meters;
    }
  }
  if (buckets.size === 0) return null;
  return [...buckets.entries()].sort(([a], [b]) => a - b).map(([km, bucket]) => toSegment(km, bucket));
}
