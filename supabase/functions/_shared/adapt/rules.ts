import { applyCap } from './cap.ts';
import type { Decision, RuleId, Verdict, WeekInputs } from './types.ts';

export const PAIN_STOP_LEVEL = 4;
export const PAIN_MILD_MIN = 1;
export const HIGH_RPE_MIN = 8;
export const RPE_AVG_LIMIT = 5;
export const COMPLETED_AVG_LIMIT = 0.8;
export const LOW_CONFIDENCE_SESSIONS = 3;
export const MAX_STEPS_LOW_CONFIDENCE = 1;

interface RawVerdict {
  decision: Decision;
  steps: number;
  ruleId: RuleId;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function minimumDone(planned: number): number {
  return Math.max(2, Math.ceil((planned * 2) / 3));
}

function hasSkip(inputs: WeekInputs, reasons: WeekInputs['skipReasons']): boolean {
  return inputs.skipReasons.some((reason) => reasons.includes(reason));
}

function painRegress(inputs: WeekInputs): RawVerdict | null {
  const painTriggered =
    inputs.painMax >= PAIN_STOP_LEVEL ||
    inputs.painAlteredGait ||
    inputs.painNextDay ||
    hasSkip(inputs, ['pain']);
  if (painTriggered) return { decision: 'regress', steps: 1, ruleId: 'regress_pain' };
  if (inputs.painMax >= PAIN_MILD_MIN) return { decision: 'hold', steps: 0, ruleId: 'hold_pain_mild' };
  return null;
}

function gapRegress(inputs: WeekInputs): RawVerdict | null {
  const days = inputs.daysSinceLastRun;
  if (days === null) return null;
  if (days >= 28) return { decision: 'regress', steps: inputs.weekNumber - 1, ruleId: 'regress_gap_28' };
  if (days >= 14) return { decision: 'regress', steps: 2, ruleId: 'regress_gap_14' };
  if (days >= 7) return { decision: 'regress', steps: 1, ruleId: 'regress_gap_7' };
  return null;
}

function noRunRegress(inputs: WeekInputs): RawVerdict | null {
  const explainedByLogistics = hasSkip(inputs, ['time', 'weather']);
  if (inputs.done === 0 && !explainedByLogistics) {
    return { decision: 'regress', steps: 1, ruleId: 'regress_no_run' };
  }
  return null;
}

function rpeRepeat(inputs: WeekInputs): RawVerdict | null {
  const highRpe = inputs.rpeValues.filter((value) => value >= HIGH_RPE_MIN).length;
  if (highRpe >= 2 || (highRpe >= 1 && inputs.done <= 2)) {
    return { decision: 'repeat', steps: 0, ruleId: 'repeat_rpe' };
  }
  return null;
}

function underMinimumRepeat(inputs: WeekInputs): RawVerdict | null {
  if (inputs.done < minimumDone(inputs.planned)) {
    return { decision: 'repeat', steps: 0, ruleId: 'repeat_under_minimum' };
  }
  return null;
}

function consolidateHold(inputs: WeekInputs): RawVerdict | null {
  const rpeAvg = average(inputs.rpeValues);
  const completedAvg = average(inputs.completedFractions) ?? 1;
  const heavy = rpeAvg !== null && rpeAvg > RPE_AVG_LIMIT;
  if (inputs.done >= 2 && (heavy || completedAvg < COMPLETED_AVG_LIMIT)) {
    return { decision: 'hold', steps: 0, ruleId: 'hold_consolidate' };
  }
  return null;
}

export function evaluateBaseRules(inputs: WeekInputs): RawVerdict {
  if (inputs.painStopped) return { decision: 'pause', steps: 0, ruleId: 'pause_pain_stop' };
  const checks = [
    painRegress,
    gapRegress,
    noRunRegress,
    rpeRepeat,
    underMinimumRepeat,
    consolidateHold,
  ];
  for (const check of checks) {
    const verdict = check(inputs);
    if (verdict) return verdict;
  }
  return { decision: 'advance', steps: 0, ruleId: 'advance' };
}

export function limitForConfidence(verdict: RawVerdict, inputs: WeekInputs): RawVerdict {
  const lowConfidence = inputs.sessionsObservedTotal < LOW_CONFIDENCE_SESSIONS;
  const isSoftRegress = verdict.decision === 'regress' && verdict.ruleId !== 'regress_pain';
  if (lowConfidence && isSoftRegress) {
    return { ...verdict, steps: Math.min(verdict.steps, MAX_STEPS_LOW_CONFIDENCE) };
  }
  return verdict;
}

export function applyWeekOneFloor(verdict: RawVerdict, inputs: WeekInputs): RawVerdict {
  if (verdict.decision !== 'regress') return verdict;
  const maxSteps = Math.max(0, inputs.weekNumber - 1);
  const steps = Math.min(verdict.steps, maxSteps);
  if (steps === 0) return { decision: 'repeat', steps: 0, ruleId: verdict.ruleId };
  return { ...verdict, steps };
}

export function applyColdStart(verdict: RawVerdict, inputs: WeekInputs): RawVerdict {
  if (inputs.weekNumber !== 1) return verdict;
  const first = inputs.firstSession;
  const firstWasHard =
    first !== null &&
    ((first.rpe !== null && first.rpe >= HIGH_RPE_MIN) ||
      first.painLevel >= PAIN_STOP_LEVEL ||
      first.completedFraction < 1);
  if (firstWasHard && (verdict.decision === 'advance' || verdict.decision === 'hold')) {
    return { decision: 'repeat', steps: 0, ruleId: 'cold_start_repeat' };
  }
  if (verdict.decision === 'advance' && !inputs.firstTwoCompletedEasy) {
    return { decision: 'hold', steps: 0, ruleId: 'cold_start_hold' };
  }
  return verdict;
}

export function decideWeek(inputs: WeekInputs): Verdict {
  const base = evaluateBaseRules(inputs);
  const limited = applyColdStart(applyWeekOneFloor(limitForConfidence(base, inputs), inputs), inputs);
  const applicable = limited.decision !== 'advance' || (!inputs.isPlanLocked && !inputs.isLastWeek);
  const verdict: Verdict = {
    decision: limited.decision,
    steps: limited.steps,
    ruleId: limited.ruleId,
    applicable,
    capped: false,
    capSeconds: null,
  };
  return applicable ? applyCap(verdict, inputs) : verdict;
}
