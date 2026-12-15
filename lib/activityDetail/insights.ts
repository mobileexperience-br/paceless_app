import type { ChartPoint, ZoneShare } from './derive.ts';

const PERCENT = 100;
const HIGH_ZONES = new Set([4, 5]);
const SAME_TIME_TOLERANCE_S = 5;

export function sameDuration(a: number, b: number): boolean {
  return Math.abs(a - b) <= SAME_TIME_TOLERANCE_S;
}

export function highZoneSummary(zones: readonly ZoneShare[]): string | null {
  if (zones.length === 0) return null;
  const share = zones.filter((zone) => HIGH_ZONES.has(zone.zone)).reduce((sum, zone) => sum + zone.share, 0);
  return `${String(Math.round(share * PERCENT))}% do tempo em zonas altas (Z4–Z5)`;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  if (sorted.length % 2 === 1) return upper;
  return ((sorted[middle - 1] ?? upper) + upper) / 2;
}

export function rollingMedian(points: readonly ChartPoint[], window: number): ChartPoint[] {
  const half = Math.floor(window / 2);
  return points.map((point, index) => {
    const slice = points.slice(Math.max(0, index - half), index + half + 1).map((item) => item.y);
    return { x: point.x, y: median(slice) };
  });
}

export function averageY(points: readonly ChartPoint[]): number | null {
  if (points.length === 0) return null;
  return points.reduce((sum, point) => sum + point.y, 0) / points.length;
}

export function ticks(min: number, max: number, count: number): number[] {
  if (count < 2) return [min];
  const step = (max - min) / (count - 1);
  return Array.from({ length: count }, (_, index) => min + step * index);
}

export function formatClock(totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = String(rounded % 60).padStart(2, '0');
  if (hours > 0) return `${String(hours)}:${String(minutes).padStart(2, '0')}:${seconds}`;
  return `${String(minutes)}:${seconds}`;
}
