import { rpeFromLevel, isPerceivedEffortLevel } from './inputs.ts';
import type { FirstSessionSignal, SkipReason, WeekInputs } from './types.ts';

type Row = Record<string, unknown>;

const SKIP_REASONS: readonly SkipReason[] = ['time', 'fatigue', 'pain', 'weather', 'motivation', 'other'];
const EASY_RPE_MAX = 4;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter(isRow) : [];
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function bool(value: unknown): boolean {
  return value === true;
}

function rpeOf(row: Row): number | null {
  const explicit = num(row['rpe']);
  if (explicit !== null) return explicit;
  const level = row['perceived_effort'];
  return typeof level === 'string' && isPerceivedEffortLevel(level) ? rpeFromLevel(level) : null;
}

function fractionOf(row: Row): number | null {
  const explicit = num(row['completed_fraction']);
  if (explicit !== null) return Math.min(1, Math.max(0, explicit));
  const duration = num(row['duration_seconds']);
  const target = num(row['target_seconds']);
  if (duration === null || target === null || target <= 0) return null;
  return Math.min(1, duration / target);
}

function isSkipReason(value: unknown): value is SkipReason {
  return typeof value === 'string' && (SKIP_REASONS as readonly string[]).includes(value);
}

function firstSignal(first: Row | undefined): FirstSessionSignal | null {
  if (!first) return null;
  return {
    rpe: rpeOf(first),
    painLevel: num(first['pain_level']) ?? 0,
    completedFraction: fractionOf(first) ?? 1,
  };
}

function firstTwoEasy(firsts: Row[]): boolean {
  if (firsts.length < 2) return false;
  return firsts.every((row) => {
    const rpe = rpeOf(row);
    return rpe !== null && rpe <= EASY_RPE_MAX && (fractionOf(row) ?? 1) >= 1;
  });
}

export function weekInputsFromSnapshot(snapshot: unknown): WeekInputs | null {
  if (!isRow(snapshot) || !isRow(snapshot['state'])) return null;
  const state = snapshot['state'];
  const pain = isRow(snapshot['pain']) ? snapshot['pain'] : {};
  const sessions = rows(snapshot['sessions']);
  const completed = sessions.filter((row) => row['status'] === 'completed');
  const firsts = rows(snapshot['first_sessions']);
  const weekOneSeconds = num(snapshot['week_one_longest_seconds']) ?? 0;

  return {
    done: completed.length,
    planned: sessions.length,
    rpeValues: completed.map(rpeOf).filter((value): value is number => value !== null),
    painMax: num(pain['max']) ?? 0,
    painAlteredGait: bool(pain['altered_gait']),
    painNextDay: bool(pain['next_day']),
    painStopped: bool(pain['stopped']),
    completedFractions: completed.map(fractionOf).filter((value): value is number => value !== null),
    skipReasons: sessions.map((row) => row['skip_reason']).filter(isSkipReason),
    daysSinceLastRun: num(snapshot['days_since_last_run']),
    longest30dSeconds: num(snapshot['longest_30d_seconds']),
    sessionsObservedTotal: num(snapshot['sessions_observed_total']) ?? 0,
    weekNumber: num(state['current_week']) ?? 1,
    isLastWeek: bool(state['is_last_week']),
    isPlanLocked: state['block_reason'] === 'locked',
    isContinuousBlock: false,
    nextWeekLongestSessionSeconds: num(snapshot['next_week_longest_seconds']) ?? 0,
    onboardingSessionSeconds: weekOneSeconds,
    firstSession: firstSignal(firsts[0]),
    firstTwoCompletedEasy: firstTwoEasy(firsts),
  };
}
