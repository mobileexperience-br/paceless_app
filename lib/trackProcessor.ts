import { haversineMeters, paceSecondsPerKm, type RoutePoint } from '@/lib/geo';
import { advanceSplits, withPartialSplit, type Split } from '@/lib/splits';
import type { RawFix, Sample, TrackState } from '@/lib/trackState';

export type { RawFix, Sample, TrackState } from '@/lib/trackState';

export const MAX_ACCURACY_METERS = 20;
export const MIN_SEGMENT_METERS = 5;
export const MIN_AVERAGE_PACE_METERS = 100;
export const MIN_STORABLE_PACE_SECONDS_PER_KM = 60;
export const MAX_STORABLE_PACE_SECONDS_PER_KM = 3600;
const MAX_SPEED_METERS_PER_SECOND = 12;
const MIN_MOVING_SPEED_METERS_PER_SECOND = 0.5;
const MAX_CONSECUTIVE_JUMPS = 3;
const MS_PER_SECOND = 1000;
const METERS_PER_KM = 1000;
const SAMPLE_RETENTION_MS = 60000;
const WINDOW_MS = 30000;
const WINDOW_METERS = 150;
const MIN_WINDOW_SECONDS = 5;
const MIN_WINDOW_METERS = 10;
const STALE_MS = 15000;
const PACE_STALE_MS = Math.max(STALE_MS, (MAX_ACCURACY_METERS / MIN_MOVING_SPEED_METERS_PER_SECOND) * MS_PER_SECOND);
const PACE_MIN_METERS = 100;

export type GpsSignal = 'searching' | 'weak' | 'good';

export interface LastFix {
  timestamp: number;
  accuracy: number | null;
}

export function signalFor(lastFix: LastFix | null, nowMs: number): GpsSignal {
  if (!lastFix) return 'searching';
  const poorAccuracy = lastFix.accuracy === null || lastFix.accuracy > MAX_ACCURACY_METERS;
  if (nowMs - lastFix.timestamp > STALE_MS || poorAccuracy) return 'weak';
  return 'good';
}

export function createTrack(splitMeters: number): TrackState {
  return {
    distanceMeters: 0,
    movingMs: 0,
    elapsedMs: 0,
    last: null,
    lastAccuracy: null,
    anchor: null,
    jumps: 0,
    route: [],
    samples: [],
    splits: [],
    splitStartMs: 0,
    splitMeters,
  };
}

function trimSamples(samples: Sample[], latest: number): Sample[] {
  return samples.filter((sample) => latest - sample.timestamp <= SAMPLE_RETENTION_MS);
}

function segmentThreshold(accuracy: number): number {
  return Math.max(MIN_SEGMENT_METERS, accuracy);
}

export function isFreshFix(fix: RawFix, activatedAtMs: number): boolean {
  return fix.timestamp >= activatedAtMs - STALE_MS;
}

export function applyFix(state: TrackState, fix: RawFix, active: boolean): TrackState {
  if (fix.accuracy === null || fix.accuracy > MAX_ACCURACY_METERS) return state;
  const point: RoutePoint = { latitude: fix.latitude, longitude: fix.longitude, timestamp: fix.timestamp };
  const previous = state.last;
  if (!previous) {
    if (!active) return { ...state, last: point, lastAccuracy: fix.accuracy, anchor: point };
    return {
      ...state,
      last: point, lastAccuracy: fix.accuracy,
      anchor: point,
      route: [...state.route, point],
      samples: [{ timestamp: point.timestamp, meters: state.distanceMeters }],
    };
  }

  const seconds = (point.timestamp - previous.timestamp) / MS_PER_SECOND;
  const meters = haversineMeters(previous, point);
  const isJump = seconds <= 0 || meters / seconds > MAX_SPEED_METERS_PER_SECOND;
  if (isJump && state.jumps < MAX_CONSECUTIVE_JUMPS) return { ...state, jumps: state.jumps + 1 };
  const base: TrackState = { ...state, jumps: 0, last: point, lastAccuracy: fix.accuracy };
  if (!active) return { ...base, samples: [], anchor: point };
  const elapsedMs = state.elapsedMs + Math.max(0, seconds) * MS_PER_SECOND;
  const timed: TrackState = { ...base, elapsedMs };
  if (isJump) {
    return {
      ...timed,
      anchor: point,
      route: [...state.route, point],
      samples: [{ timestamp: point.timestamp, meters: state.distanceMeters }],
    };
  }

  const anchor = state.anchor ?? previous;
  const anchorMeters = haversineMeters(anchor, point);
  if (anchorMeters < segmentThreshold(fix.accuracy)) return timed;
  const anchorSeconds = Math.max(0, point.timestamp - anchor.timestamp) / MS_PER_SECOND;
  const movingSeconds = anchorSeconds > 0 && anchorMeters / anchorSeconds >= MIN_MOVING_SPEED_METERS_PER_SECOND ? anchorSeconds : seconds;
  const distanceMeters = state.distanceMeters + anchorMeters;
  const movingMs = state.movingMs + movingSeconds * MS_PER_SECOND;
  const progress = advanceSplits(
    { splits: state.splits, splitStartMs: state.splitStartMs },
    state.distanceMeters,
    distanceMeters,
    state.elapsedMs,
    elapsedMs,
    state.splitMeters,
  );
  return {
    ...timed,
    anchor: point,
    distanceMeters,
    movingMs,
    route: [...state.route, point],
    samples: [
      ...trimSamples(state.samples, point.timestamp),
      { timestamp: point.timestamp, meters: distanceMeters },
    ],
    splits: progress.splits,
    splitStartMs: progress.splitStartMs,
  };
}

export function averagePaceFor(distanceMeters: number, seconds: number): number | null {
  return distanceMeters >= MIN_AVERAGE_PACE_METERS ? paceSecondsPerKm(distanceMeters, seconds) : null;
}

export function storablePace(pace: number | null): number | null {
  if (pace === null || pace < MIN_STORABLE_PACE_SECONDS_PER_KM || pace > MAX_STORABLE_PACE_SECONDS_PER_KM) return null;
  return pace;
}

export function currentPace(state: TrackState, nowMs: number): number | null {
  if (state.distanceMeters < PACE_MIN_METERS) return null;
  const { samples } = state;
  const latest = samples[samples.length - 1];
  if (!latest || nowMs - latest.timestamp > PACE_STALE_MS) return null;
  let start = latest;
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    const candidate = samples[i];
    if (!candidate) break;
    if (latest.meters - candidate.meters > WINDOW_METERS) break;
    if (latest.timestamp - candidate.timestamp > WINDOW_MS) {
      if (start === latest && latest.timestamp - candidate.timestamp <= PACE_STALE_MS) start = candidate;
      break;
    }
    start = candidate;
  }
  const windowSeconds = (latest.timestamp - start.timestamp) / MS_PER_SECOND;
  const windowMeters = latest.meters - start.meters;
  if (windowSeconds < MIN_WINDOW_SECONDS || windowMeters < MIN_WINDOW_METERS) return null;
  return windowSeconds / (windowMeters / METERS_PER_KM);
}

export function finishTrack(state: TrackState): TrackState {
  const { anchor, last, lastAccuracy } = state;
  if (!anchor || !last || lastAccuracy === null) return state;
  const residueMeters = haversineMeters(anchor, last);
  if (residueMeters < segmentThreshold(lastAccuracy)) return state;
  const distanceMeters = state.distanceMeters + residueMeters;
  const progress = advanceSplits(
    { splits: state.splits, splitStartMs: state.splitStartMs },
    state.distanceMeters,
    distanceMeters,
    state.elapsedMs,
    state.elapsedMs,
    state.splitMeters,
  );
  return {
    ...state,
    anchor: last,
    distanceMeters,
    route: [...state.route, last],
    splits: progress.splits,
    splitStartMs: progress.splitStartMs,
  };
}

export function trackSplits(state: TrackState): Split[] {
  return withPartialSplit(
    { splits: state.splits, splitStartMs: state.splitStartMs },
    state.distanceMeters,
    state.elapsedMs,
    state.splitMeters,
  );
}
