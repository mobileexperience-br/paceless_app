export const RULE_VERSION = 'v1.0';

export type Decision = 'advance' | 'hold' | 'repeat' | 'regress' | 'pause';

export type RuleId =
  | 'pause_pain_stop'
  | 'regress_pain'
  | 'hold_pain_mild'
  | 'regress_gap_28'
  | 'regress_gap_14'
  | 'regress_gap_7'
  | 'regress_no_run'
  | 'repeat_rpe'
  | 'repeat_under_minimum'
  | 'hold_consolidate'
  | 'advance'
  | 'cold_start_repeat'
  | 'cold_start_hold';

export type SkipReason = 'time' | 'fatigue' | 'pain' | 'weather' | 'motivation' | 'other';

export interface WeekInputs {
  done: number;
  planned: number;
  rpeValues: number[];
  painMax: number;
  painAlteredGait: boolean;
  painNextDay: boolean;
  painStopped: boolean;
  completedFractions: number[];
  skipReasons: SkipReason[];
  daysSinceLastRun: number | null;
  longest30dSeconds: number | null;
  sessionsObservedTotal: number;
  weekNumber: number;
  isLastWeek: boolean;
  isPlanLocked: boolean;
  isContinuousBlock: boolean;
  nextWeekLongestSessionSeconds: number;
  onboardingSessionSeconds: number;
  firstSession: FirstSessionSignal | null;
  firstTwoCompletedEasy: boolean;
}

export interface FirstSessionSignal {
  rpe: number | null;
  painLevel: number;
  completedFraction: number;
}

export interface Verdict {
  decision: Decision;
  steps: number;
  ruleId: RuleId;
  applicable: boolean;
  capped: boolean;
  capSeconds: number | null;
}
