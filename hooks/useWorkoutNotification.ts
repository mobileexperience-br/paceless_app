import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import {
  addWorkoutActionListener,
  consumePendingWorkoutAction,
  isWorkoutNotificationAvailable,
  updateWorkoutNotification,
} from '@/modules/workout-notification';
import type { RunTracker } from '@/hooks/useRunTracker';
import type { StopwatchState } from '@/hooks/useStopwatch';
import type { WorkoutType } from '@/lib/activities';
import { subscribeFixes } from '@/lib/trackBuffer';
import { TRACKING_TASK } from '@/lib/trackingTask';
import {
  buildNotificationContent,
  shouldPublish,
  type PublishedNotification,
  type WorkoutNotificationAction,
  type WorkoutNotificationInput,
} from '@/lib/workoutNotificationContent';
import { palettes } from '@/theme';
import type { DistanceUnit } from '@/types/preferences';

const REFRESH_MS = 5000;

interface WorkoutNotificationOptions {
  type: WorkoutType;
  stopwatch: StopwatchState;
  tracker: RunTracker;
  bpm: number | null;
  strapLost: boolean;
  unit: DistanceUnit;
  enabled: boolean;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
}

export function useWorkoutNotification(options: WorkoutNotificationOptions): void {
  const { type, stopwatch, tracker, bpm, strapLost, unit, enabled, onPause, onResume, onFinish } = options;
  const input: WorkoutNotificationInput = {
    type,
    paused: stopwatch.startedAt === null,
    accumulatedMs: stopwatch.accumulatedMs,
    startedAt: stopwatch.startedAt,
    distanceMeters: tracker.distanceMeters,
    currentPaceSecondsPerKm: tracker.currentPaceSecondsPerKm,
    averagePaceSecondsPerKm: tracker.averagePaceSecondsPerKm,
    bpm,
    strapLost,
    signal: tracker.signal,
    unit,
  };
  const inputRef = useRef<WorkoutNotificationInput>(input);
  const publishedRef = useRef<PublishedNotification | null>(null);
  const handlersRef = useRef({ onPause, onResume, onFinish });

  useEffect(() => {
    inputRef.current = input;
    handlersRef.current = { onPause, onResume, onFinish };
  });

  useEffect(() => {
    if (!enabled || !isWorkoutNotificationAvailable()) return undefined;
    const handle = (action: WorkoutNotificationAction): void => {
      const handlers = handlersRef.current;
      if (action === 'pause') handlers.onPause();
      else if (action === 'resume') handlers.onResume();
      else handlers.onFinish();
    };
    const drain = (): void => {
      const pending = consumePendingWorkoutAction();
      if (pending !== null) handle(pending);
    };
    const subscription = addWorkoutActionListener(handle);
    drain();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') drain();
    });
    return (): void => {
      subscription?.remove();
      appState.remove();
    };
  }, [enabled]);

  const content = buildNotificationContent(input);
  const contentKey = JSON.stringify(content);

  useEffect(() => {
    if (!enabled || !isWorkoutNotificationAvailable()) return undefined;
    const publish = (): void => {
      const current = inputRef.current;
      const next = buildNotificationContent(current);
      const now = Date.now();
      if (!shouldPublish(publishedRef.current, next, now, current.distanceMeters)) return;
      const { paused: _paused, ...rest } = next;
      const posted = updateWorkoutNotification({ ...rest, channelSuffix: TRACKING_TASK, color: palettes.light.primary });
      if (posted) publishedRef.current = { content: next, atMs: now, distanceMeters: current.distanceMeters };
    };
    publish();
    const id = setInterval(publish, REFRESH_MS);
    const unsubscribe = subscribeFixes((): void => {
      void Promise.resolve().then(publish);
    });
    return (): void => {
      clearInterval(id);
      unsubscribe();
    };
  }, [enabled, contentKey]);
}
