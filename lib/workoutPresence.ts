import { setResuming } from '@/lib/resumePrompt';

const OPENING_WINDOW_MS = 5000;
const START_AUTHORIZATION_MS = 60000;

let mountedWorkouts = 0;
let openingUntil = 0;
let startAuthorizedUntil = 0;

export function reserveWorkoutOpen(now: number = Date.now()): void {
  openingUntil = now + OPENING_WINDOW_MS;
  startAuthorizedUntil = now + START_AUTHORIZATION_MS;
}

export function isWorkoutStartAuthorized(now: number = Date.now()): boolean {
  return now < startAuthorizedUntil;
}

export function setWorkoutOpen(open: boolean): void {
  mountedWorkouts = Math.max(0, mountedWorkouts + (open ? 1 : -1));
  openingUntil = 0;
  startAuthorizedUntil = 0;
  if (open) setResuming(false);
}

export function isWorkoutMounted(): boolean {
  return mountedWorkouts > 0;
}

export function isWorkoutOpen(now: number = Date.now()): boolean {
  return mountedWorkouts > 0 || now < openingUntil;
}
