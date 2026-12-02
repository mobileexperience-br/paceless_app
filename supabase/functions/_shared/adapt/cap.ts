import type { Verdict, WeekInputs } from './types.ts';

export const CAP_GROWTH_PERCENT = 110;
export const CAP_BUMP_SECONDS = 300;

export function capSecondsFor(inputs: WeekInputs): number {
  if (inputs.longest30dSeconds === null) return inputs.onboardingSessionSeconds;
  const longest = inputs.longest30dSeconds;
  return Math.max(Math.round((longest * CAP_GROWTH_PERCENT) / 100), longest + CAP_BUMP_SECONDS);
}

export function applyCap(verdict: Verdict, inputs: WeekInputs): Verdict {
  if (verdict.decision !== 'advance' || inputs.isContinuousBlock) return verdict;
  const limit = capSecondsFor(inputs);
  if (inputs.nextWeekLongestSessionSeconds <= limit) return verdict;
  return { ...verdict, capped: true, capSeconds: limit };
}
