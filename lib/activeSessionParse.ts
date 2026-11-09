import { randomUUID } from 'expo-crypto';
import { isRecord, workoutTypes } from '@/lib/activities';
import type { RoutePoint } from '@/lib/geo';
import type { Split } from '@/lib/splits';
import type { PlanStep } from '@/types/training';
import type { Sample, TrackState } from '@/lib/trackProcessor';
import type { ActiveSession, SessionGuide, StopwatchSnapshot } from '@/lib/activeSession';

const STEP_KINDS: readonly string[] = ['warmup', 'cooldown', 'run', 'walk', 'strength'];

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPoint(value: unknown): value is RoutePoint {
  return (
    isRecord(value) &&
    isNumber(value['latitude']) &&
    isNumber(value['longitude']) &&
    isNumber(value['timestamp'])
  );
}

function isSample(value: unknown): value is Sample {
  return isRecord(value) && isNumber(value['timestamp']) && isNumber(value['meters']);
}

function isSplit(value: unknown): value is Split {
  return (
    isRecord(value) &&
    isNumber(value['index']) &&
    isNumber(value['meters']) &&
    isNumber(value['seconds'])
  );
}

function isPlanStep(value: unknown): value is PlanStep {
  if (!isRecord(value)) return false;
  if (value['kind'] === 'repeat') {
    return isNumber(value['times']) && listOf(value['steps'], isPlanStep) !== null;
  }
  const kind = value['kind'];
  return typeof kind === 'string' && STEP_KINDS.includes(kind) && isNumber(value['durationSec']) && typeof value['label'] === 'string';
}

function parseGuide(value: unknown): SessionGuide | null {
  if (!isRecord(value)) return null;
  const steps = listOf(value['steps'], isPlanStep);
  if (steps === null) return null;
  const title = typeof value['title'] === 'string' ? value['title'] : null;
  return { title, steps };
}

function listOf<T>(value: unknown, guard: (item: unknown) => item is T): T[] | null {
  if (!Array.isArray(value)) return null;
  const items: unknown[] = value;
  return items.every(guard) ? items : null;
}

export function parseJson(stored: string | null): unknown {
  if (stored === null) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

function parseTrack(value: unknown, route: RoutePoint[]): TrackState | null {
  if (!isRecord(value)) return null;
  const { distanceMeters, movingMs, jumps, splitStartMs, splitMeters, last } = value;
  const storedAnchor = value['anchor'];
  const samples = listOf(value['samples'], isSample);
  const splits = listOf(value['splits'], isSplit);
  if (
    !isNumber(distanceMeters) ||
    !isNumber(movingMs) ||
    !isNumber(jumps) ||
    !isNumber(splitStartMs) ||
    !isNumber(splitMeters) ||
    !samples ||
    !splits ||
    (last !== null && !isPoint(last))
  ) {
    return null;
  }
  const elapsedMs = isNumber(value['elapsedMs']) ? value['elapsedMs'] : movingMs;
  const anchor = isPoint(storedAnchor) ? storedAnchor : last;
  const lastAccuracy = isNumber(value['lastAccuracy']) ? value['lastAccuracy'] : null;
  return { distanceMeters, movingMs, elapsedMs, last, lastAccuracy, anchor, jumps, route, samples, splits, splitStartMs, splitMeters };
}

function parseStopwatch(value: unknown): StopwatchSnapshot | null {
  if (!isRecord(value)) return null;
  const { accumulatedMs, startedAt } = value;
  if (!isNumber(accumulatedMs) || (startedAt !== null && !isNumber(startedAt))) return null;
  return { accumulatedMs, startedAt };
}

export function parseSession(stored: unknown, route: unknown): ActiveSession | null {
  if (!isRecord(stored)) return null;
  const { startedAt, type, updatedAt, userId } = stored;
  const planLink = stored['userPlanWorkoutId'];
  const storedActivityId = stored['activityId'];
  const points = listOf(route, isPoint);
  const stopwatch = parseStopwatch(stored['stopwatch']);
  const track = points ? parseTrack(stored['track'], points) : null;
  const workoutType = workoutTypes.find((candidate) => candidate === type);
  if (!isNumber(startedAt) || !isNumber(updatedAt) || typeof userId !== 'string' || !workoutType || !stopwatch || !track) {
    return null;
  }
  const userPlanWorkoutId = typeof planLink === 'string' ? planLink : null;
  const activityId = typeof storedActivityId === 'string' && storedActivityId !== '' ? storedActivityId : randomUUID();
  const locked = stored['locked'] === true;
  const guide = parseGuide(stored['guide']);
  return { userId, activityId, startedAt, type: workoutType, userPlanWorkoutId, updatedAt, stopwatch, track, locked, guide };
}
