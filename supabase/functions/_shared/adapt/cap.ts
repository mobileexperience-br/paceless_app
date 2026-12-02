import type { Verdict, WeekInputs } from './types.ts';

export const CAP_BUMP_SECONDS = 300;
export const CAP_FLOOR_SECONDS = 1;

export function capSecondsFor(inputs: WeekInputs): number {
  if (inputs.longest30dSeconds === null) return Math.max(CAP_FLOOR_SECONDS, inputs.onboardingSessionSeconds);
  const longest = inputs.longest30dSeconds;
  return Math.max(CAP_FLOOR_SECONDS, longest, longest + CAP_BUMP_SECONDS);
}

export function applyCap(verdict: Verdict, inputs: WeekInputs): Verdict {
  if (verdict.decision !== 'advance' || inputs.isContinuousBlock) return verdict;
  const limit = capSecondsFor(inputs);
  if (inputs.nextWeekLongestSessionSeconds <= limit) return verdict;
  return { ...verdict, capped: true, capSeconds: limit };
}
