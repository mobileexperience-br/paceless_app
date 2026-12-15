import { haversineMeters, type RoutePoint } from '@/lib/geo';
import type { Split } from '@/lib/splits';

const MS_PER_SECOND = 1000;
export const MAX_SEGMENT_GAP_MS = 30000;

export interface RouteProgress {
  meters: number;
  timestamp: number;
}

export function routeProgress(route: readonly RoutePoint[]): RouteProgress[] {
  const first = route[0];
  if (!first) return [];
  const progress: RouteProgress[] = [{ meters: 0, timestamp: first.timestamp }];
  let meters = 0;
  for (let index = 1; index < route.length; index += 1) {
    const previous = route[index - 1];
    const current = route[index];
    if (!previous || !current) continue;
    const gap = current.timestamp - previous.timestamp;
    if (gap > 0 && gap <= MAX_SEGMENT_GAP_MS) meters += haversineMeters(previous, current);
    progress.push({ meters, timestamp: current.timestamp });
  }
  return progress;
}

function crossingMs(progress: readonly RouteProgress[], target: number): number | null {
  for (let index = 1; index < progress.length; index += 1) {
    const previous = progress[index - 1];
    const current = progress[index];
    if (!previous || !current || current.meters < target || current.meters === previous.meters) continue;
    const fraction = (target - previous.meters) / (current.meters - previous.meters);
    return previous.timestamp + fraction * (current.timestamp - previous.timestamp);
  }
  return null;
}

function summedBoundaries(splits: readonly Split[]): number[] {
  let end = 0;
  return splits.map((split) => (end += split.seconds));
}

export function splitEndOffsets(splits: readonly Split[], route: readonly RoutePoint[], startedAtMs: number): number[] {
  const progress = routeProgress(route);
  const routeMeters = progress.at(-1)?.meters ?? 0;
  const splitMeters = splits.reduce((sum, split) => sum + split.meters, 0);
  if (routeMeters <= 0 || splitMeters <= 0) return summedBoundaries(splits);
  const scale = routeMeters / splitMeters;
  let covered = 0;
  return splits.map((split, position) => {
    covered += split.meters;
    if (position === splits.length - 1) return Number.POSITIVE_INFINITY;
    const crossed = crossingMs(progress, covered * scale);
    return crossed === null ? Number.POSITIVE_INFINITY : (crossed - startedAtMs) / MS_PER_SECOND;
  });
}
