const hourMs = 3_600_000;
const dayMs = 86_400_000;

export const eventWindow = { minHours: 2, maxDays: 30 } as const;
export const inviteWindow = { minHours: 2, maxDays: 14 } as const;
export const capacityRange = { min: 3, max: 20 } as const;

export interface TimeWindow {
  minHours: number;
  maxDays: number;
}

export function isWithinWindow(startsAt: Date, now: Date, window: TimeWindow): boolean {
  const delta = startsAt.getTime() - now.getTime();
  return delta >= window.minHours * hourMs && delta <= window.maxDays * dayMs;
}

export function isValidCapacity(capacity: number): boolean {
  return Number.isInteger(capacity) && capacity >= capacityRange.min && capacity <= capacityRange.max;
}

export function hasRoom(participants: number, capacity: number): boolean {
  return participants < capacity;
}

export function isPast(startsAt: Date, now: Date): boolean {
  return startsAt.getTime() <= now.getTime();
}

export function isReminderDue(startsAt: Date, now: Date): boolean {
  const delta = startsAt.getTime() - now.getTime();
  return delta > 0 && delta <= 2 * hourMs;
}

export function isCheckinDue(startsAt: Date, durationMin: number, now: Date): boolean {
  return now.getTime() >= startsAt.getTime() + durationMin * 60_000 + hourMs;
}
