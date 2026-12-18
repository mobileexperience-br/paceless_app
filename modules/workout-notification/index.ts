import { requireOptionalNativeModule, type EventSubscription, type NativeModule } from 'expo';
import type { WorkoutNotificationAction, WorkoutNotificationContent } from '@/lib/workoutNotificationContent';

interface NativeContent extends Omit<WorkoutNotificationContent, 'paused'> {
  channelSuffix: string;
  color: string;
}

interface ActionEvent {
  action: string;
}

type Events = Record<'onAction', (event: ActionEvent) => void>;

declare class WorkoutNotificationNative extends NativeModule<Events> {
  update(content: NativeContent): boolean;
  consumePendingAction(): string | null;
}

const native = requireOptionalNativeModule<WorkoutNotificationNative>('WorkoutNotification');

function toAction(value: string | null): WorkoutNotificationAction | null {
  return value === 'pause' || value === 'resume' || value === 'finish' ? value : null;
}

export function isWorkoutNotificationAvailable(): boolean {
  return native !== null;
}

export function updateWorkoutNotification(content: NativeContent): boolean {
  return native?.update(content) ?? false;
}

export function consumePendingWorkoutAction(): WorkoutNotificationAction | null {
  return toAction(native?.consumePendingAction() ?? null);
}

export function addWorkoutActionListener(
  listener: (action: WorkoutNotificationAction) => void,
): EventSubscription | null {
  return native?.addListener('onAction', (event) => {
    const action = toAction(event.action);
    if (action !== null) listener(action);
  }) ?? null;
}
