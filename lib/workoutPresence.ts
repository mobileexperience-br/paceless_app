let openWorkouts = 0;

export function setWorkoutOpen(open: boolean): void {
  openWorkouts = Math.max(0, openWorkouts + (open ? 1 : -1));
}

export function isWorkoutOpen(): boolean {
  return openWorkouts > 0;
}
