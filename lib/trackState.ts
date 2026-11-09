import type { RoutePoint } from '@/lib/geo';
import type { Split } from '@/lib/splits';

export interface RawFix {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
}

export interface Sample {
  timestamp: number;
  meters: number;
}

export interface TrackState {
  distanceMeters: number;
  movingMs: number;
  elapsedMs: number;
  last: RoutePoint | null;
  lastAccuracy: number | null;
  anchor: RoutePoint | null;
  jumps: number;
  route: RoutePoint[];
  samples: Sample[];
  splits: Split[];
  splitStartMs: number;
  splitMeters: number;
}
