import { formatElapsed } from '@/lib/elapsed';
import { distanceLabel, formatDistance, formatPaceForUnit } from '@/lib/units';
import type { WorkoutType } from '@/lib/activities';
import type { GpsSignal } from '@/lib/trackProcessor';
import type { DistanceUnit } from '@/types/preferences';

export type WorkoutNotificationAction = 'pause' | 'resume' | 'finish';

export interface WorkoutNotificationInput {
  type: WorkoutType;
  paused: boolean;
  accumulatedMs: number;
  startedAt: number | null;
  distanceMeters: number;
  currentPaceSecondsPerKm: number | null;
  averagePaceSecondsPerKm: number | null;
  bpm: number | null;
  strapLost: boolean;
  signal: GpsSignal;
  unit: DistanceUnit;
}

export interface WorkoutNotificationAvailableAction {
  key: WorkoutNotificationAction;
  label: string;
}

export interface WorkoutNotificationContent {
  header: string;
  title: string;
  text: string;
  paused: boolean;
  chronometerBaseMs: number | null;
  actions: WorkoutNotificationAvailableAction[];
}

export interface PublishedNotification {
  content: WorkoutNotificationContent;
  atMs: number;
  distanceMeters: number;
}

export const NOTIFICATION_MIN_INTERVAL_MS = 15000;
export const NOTIFICATION_MIN_DISTANCE_METERS = 100;
export const NOTIFICATION_REFRESH_MS = 30000;

const typeLabels: Record<WorkoutType, string> = { run: 'Corrida livre', walk: 'Caminhada livre' };
const pauseAction: WorkoutNotificationAvailableAction = { key: 'pause', label: 'Pausar' };
const resumeAction: WorkoutNotificationAvailableAction = { key: 'resume', label: 'Retomar' };
const finishAction: WorkoutNotificationAvailableAction = { key: 'finish', label: 'Finalizar' };

function runningText(input: WorkoutNotificationInput, paceUnit: string): string {
  if (input.signal !== 'good') return input.signal === 'weak' ? 'GPS fraco · buscando sinal' : 'Buscando sinal de GPS';
  const average = `Ritmo médio ${formatPaceForUnit(input.averagePaceSecondsPerKm, input.unit)} ${paceUnit}`;
  if (input.strapLost) return `${average} · Cinta desconectada`;
  return input.bpm === null ? average : `${average} · ${String(input.bpm)} bpm`;
}

export function buildNotificationContent(input: WorkoutNotificationInput): WorkoutNotificationContent {
  const unit = distanceLabel(input.unit);
  const paceUnit = `/${unit}`;
  if (input.paused || input.startedAt === null) {
    return {
      header: 'Pausado',
      title: `Pausado · ${formatElapsed(input.accumulatedMs)}`,
      text: 'Treino pausado',
      paused: true,
      chronometerBaseMs: null,
      actions: [resumeAction, finishAction],
    };
  }
  const distance = `${formatDistance(input.distanceMeters, input.unit, 2)} ${unit}`;
  return {
    header: typeLabels[input.type],
    title: `${distance} · ${formatPaceForUnit(input.currentPaceSecondsPerKm, input.unit)} ${paceUnit}`,
    text: runningText(input, paceUnit),
    paused: false,
    chronometerBaseMs: input.startedAt - input.accumulatedMs,
    actions: [pauseAction, finishAction],
  };
}

export function shouldPublish(
  previous: PublishedNotification | null,
  next: WorkoutNotificationContent,
  nowMs: number,
  distanceMeters: number,
): boolean {
  if (previous === null) return true;
  const last = previous.content;
  if (last.paused !== next.paused || last.chronometerBaseMs !== next.chronometerBaseMs) return true;
  if (nowMs - previous.atMs >= NOTIFICATION_REFRESH_MS) return true;
  if (last.title === next.title && last.text === next.text && last.header === next.header) return false;
  if (next.paused) return true;
  return (
    nowMs - previous.atMs >= NOTIFICATION_MIN_INTERVAL_MS ||
    Math.abs(distanceMeters - previous.distanceMeters) >= NOTIFICATION_MIN_DISTANCE_METERS
  );
}
