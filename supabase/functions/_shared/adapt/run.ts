import { reasonFor } from './reason.ts';
import { decideWeek } from './rules.ts';
import { weekInputsFromSnapshot } from './snapshot.ts';
import { RULE_VERSION } from './types.ts';
import type { Verdict, WeekInputs } from './types.ts';

export interface AdaptStore {
  dueUsers(today: string): Promise<string[]>;
  snapshot(userId: string, today: string): Promise<unknown>;
  apply(userId: string, today: string, verdict: AppliedVerdict, reason: string, inputs: WeekInputs): Promise<string>;
}

export interface AppliedVerdict extends Verdict {
  ruleVersion: string;
}

export interface RunSummary {
  due: number;
  applied: number;
  skipped: number;
  failed: number;
}

export function brazilToday(now: Date): string {
  const shifted = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

async function adaptUser(store: AdaptStore, userId: string, today: string): Promise<'applied' | 'skipped'> {
  const inputs = weekInputsFromSnapshot(await store.snapshot(userId, today));
  if (!inputs) return 'skipped';
  const verdict = decideWeek(inputs);
  if (!verdict.applicable) return 'skipped';
  const status = await store.apply(userId, today, { ...verdict, ruleVersion: RULE_VERSION }, reasonFor(verdict, inputs), inputs);
  return status === 'applied' ? 'applied' : 'skipped';
}

export async function runWeekly(store: AdaptStore, today: string): Promise<RunSummary> {
  const users = await store.dueUsers(today);
  const summary: RunSummary = { due: users.length, applied: 0, skipped: 0, failed: 0 };
  for (const userId of users) {
    try {
      const result = await adaptUser(store, userId, today);
      summary[result] += 1;
    } catch {
      summary.failed += 1;
    }
  }
  return summary;
}
