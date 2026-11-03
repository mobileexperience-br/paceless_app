import { setResuming } from '@/lib/resumePrompt';

const OPENING_WINDOW_MS = 5000;

let mountedWorkouts = 0;
let openingUntil = 0;

export function reserveWorkoutOpen(now: number = Date.now()): void {
  openingUntil = now + OPENING_WINDOW_MS;
}

export function setWorkoutOpen(open: boolean): void {
  mountedWorkouts = Math.max(0, mountedWorkouts + (open ? 1 : -1));
  openingUntil = 0;
  if (open) setResuming(false);
}

export function isWorkoutMounted(): boolean {
  return mountedWorkouts > 0;
}

export function isWorkoutOpen(now: number = Date.now()): boolean {
  return mountedWorkouts > 0 || now < openingUntil;
}
