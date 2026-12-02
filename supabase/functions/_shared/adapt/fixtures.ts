import type { WeekInputs } from './types.ts';

export function weekInputs(overrides: Partial<WeekInputs> = {}): WeekInputs {
  return {
    done: 2,
    planned: 3,
    rpeValues: [],
    painMax: 0,
    painAlteredGait: false,
    painNextDay: false,
    painStopped: false,
    completedFractions: [1, 1],
    skipReasons: [],
    daysSinceLastRun: 2,
    longest30dSeconds: 1800,
    sessionsObservedTotal: 5,
    weekNumber: 3,
    isLastWeek: false,
    isPlanLocked: false,
    isContinuousBlock: false,
    nextWeekLongestSessionSeconds: 1800,
    onboardingSessionSeconds: 1200,
    firstSession: null,
    firstTwoCompletedEasy: true,
    ...overrides,
  };
}
