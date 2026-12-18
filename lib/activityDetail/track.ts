import type { ActivitySample } from './samples.ts';

export interface TrackPoint {
  t: number;
  meters: number;
  speed: number | null;
  hr: number | null;
  cadence: number | null;
  elevation: number | null;
}

export const MOVING_SPEED_MPS = 0.5;
export const MAX_GAP_S = 30;

export function trackOf(samples: readonly ActivitySample[]): TrackPoint[] {
  const useTotals = samples.some((sample) => sample.distanceM !== null);
  const points: TrackPoint[] = [];
  let meters = 0;
  let previous: ActivitySample | null = null;
  for (const sample of samples) {
    if (useTotals) {
      if (sample.distanceM !== null) meters = Math.max(meters, sample.distanceM);
    } else if (previous !== null && sample.speedMps !== null) {
      const dt = sample.tOffsetS - previous.tOffsetS;
      if (dt > 0 && dt <= MAX_GAP_S) meters += sample.speedMps * dt;
    }
    previous = sample;
    points.push({
      t: sample.tOffsetS,
      meters,
      speed: sample.speedMps,
      hr: sample.hrBpm,
      cadence: sample.cadenceSpm,
      elevation: sample.elevationM,
    });
  }
  return points;
}

export function segmentSpeed(previous: TrackPoint, current: TrackPoint): number {
  const dt = current.t - previous.t;
  if (current.speed !== null) return current.speed;
  return dt > 0 ? (current.meters - previous.meters) / dt : 0;
}

export function isMovingSegment(previous: TrackPoint, current: TrackPoint): boolean {
  const dt = current.t - previous.t;
  return dt > 0 && dt <= MAX_GAP_S && segmentSpeed(previous, current) >= MOVING_SPEED_MPS;
}

export function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function timeAtMeters(track: readonly TrackPoint[], target: number): number | null {
  for (let index = 1; index < track.length; index += 1) {
    const previous = track[index - 1];
    const current = track[index];
    if (!previous || !current || current.meters < target) continue;
    const span = current.meters - previous.meters;
    if (span <= 0) return current.t;
    return previous.t + ((target - previous.meters) / span) * (current.t - previous.t);
  }
  return null;
}

export function metersAtTime(track: readonly TrackPoint[], t: number): number | null {
  const first = track[0];
  if (!first) return null;
  if (t <= first.t) return first.meters;
  for (let index = 1; index < track.length; index += 1) {
    const previous = track[index - 1];
    const current = track[index];
    if (!previous || !current || current.t < t) continue;
    const span = current.t - previous.t;
    if (span <= 0) return current.meters;
    return previous.meters + ((t - previous.t) / span) * (current.meters - previous.meters);
  }
  return track.at(-1)?.meters ?? null;
}
