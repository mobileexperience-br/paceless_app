import type { Split } from '@/lib/splits';
import { trackOf, type TrackPoint } from './track.ts';
import type { ActivitySample } from './samples.ts';

const BEST_EFFORT_METERS = [400, 1000, 5000, 10000];
const FULL_SPLIT_METERS = 999;
const MAX_EFFORT_SPEED_MPS = 12;

export interface Effort {
  meters: number;
  seconds: number;
  startOffsetS: number;
}

function startTime(track: readonly TrackPoint[], index: number, target: number): number {
  const previous = track[index];
  const next = track[index + 1];
  if (!previous || !next || next.meters <= previous.meters) return previous?.t ?? 0;
  return previous.t + ((target - previous.meters) / (next.meters - previous.meters)) * (next.t - previous.t);
}

export function bestEffort(track: readonly TrackPoint[], meters: number): Effort | null {
  if (meters <= 0 || (track.at(-1)?.meters ?? 0) < meters) return null;
  let best: Effort | null = null;
  let left = 0;
  for (const end of track) {
    const target = end.meters - meters;
    if (target < 0) continue;
    while ((track[left + 1]?.meters ?? Infinity) <= target) left += 1;
    const start = startTime(track, left, target);
    const seconds = end.t - start;
    if (seconds > 0 && meters / seconds <= MAX_EFFORT_SPEED_MPS && (best === null || seconds < best.seconds)) best = { meters, seconds, startOffsetS: start };
  }
  return best;
}

export function bestEfforts(samples: readonly ActivitySample[]): Effort[] | null {
  const track = trackOf(samples);
  const efforts = BEST_EFFORT_METERS.flatMap((meters) => bestEffort(track, meters) ?? []);
  return efforts.length > 0 ? efforts : null;
}

export function fastestKilometer(samples: readonly ActivitySample[]): Effort | null {
  return bestEffort(trackOf(samples), 1000);
}

export function fastestSplit(splits: readonly Split[]): Split | null {
  let best: Split | null = null;
  for (const split of splits) {
    if (split.meters < FULL_SPLIT_METERS) continue;
    if (best === null || split.seconds / split.meters < best.seconds / best.meters) best = split;
  }
  return best;
}
