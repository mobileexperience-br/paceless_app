export const PERCEIVED_EFFORT_LEVELS = ['very_easy', 'easy', 'moderate', 'hard', 'very_hard'] as const;

export type PerceivedEffortLevel = (typeof PERCEIVED_EFFORT_LEVELS)[number];

const RPE_BY_LEVEL: Record<PerceivedEffortLevel, number> = {
  very_easy: 2,
  easy: 3,
  moderate: 5,
  hard: 7,
  very_hard: 9,
};

export function rpeFromLevel(level: PerceivedEffortLevel): number {
  return RPE_BY_LEVEL[level];
}

export function isPerceivedEffortLevel(value: string): value is PerceivedEffortLevel {
  return (PERCEIVED_EFFORT_LEVELS as readonly string[]).includes(value);
}

export function rpeValuesFromLevels(levels: readonly string[]): number[] {
  return levels.filter(isPerceivedEffortLevel).map(rpeFromLevel);
}
