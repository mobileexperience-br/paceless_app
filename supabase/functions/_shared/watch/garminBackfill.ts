import { fetchJson } from './http.ts';

const BACKFILL_BASE = 'https://apis.garmin.com/wellness-api/rest/backfill';
const DAY_SECONDS = 86400;
const LEAD_SECONDS = 600;

export type BackfillKind = 'activities' | 'activityDetails';
export type BackfillOutcome = 'accepted' | 'duplicate' | 'bad_request' | 'not_allowed' | 'unauthorized' | 'failed';

export interface BackfillWindow {
  start: number;
  end: number;
}

export function windowsAround(startTimes: number[]): BackfillWindow[] {
  const sorted = [...startTimes].sort((left, right) => left - right);
  const windows: BackfillWindow[] = [];
  for (const time of sorted) {
    const last = windows[windows.length - 1];
    if (last !== undefined && time < last.end) continue;
    windows.push({ start: time - LEAD_SECONDS, end: time - LEAD_SECONDS + DAY_SECONDS });
  }
  return windows;
}

export function splitRange(start: number, end: number, maxSeconds: number): BackfillWindow[] {
  const windows: BackfillWindow[] = [];
  for (let from = start; from < end; from += maxSeconds) {
    windows.push({ start: from, end: Math.min(from + maxSeconds, end) });
  }
  return windows;
}

function outcomeFor(status: number): BackfillOutcome {
  if (status === 202 || status === 200) return 'accepted';
  if (status === 409) return 'duplicate';
  if (status === 401) return 'unauthorized';
  if (status === 400) return 'bad_request';
  if (status === 403 || status === 412) return 'not_allowed';
  return 'failed';
}

export async function requestBackfill(accessToken: string, kind: BackfillKind, window: BackfillWindow): Promise<BackfillOutcome> {
  const params = new URLSearchParams({
    summaryStartTimeInSeconds: String(Math.floor(window.start)),
    summaryEndTimeInSeconds: String(Math.floor(window.end)),
  });
  try {
    const { status } = await fetchJson(`${BACKFILL_BASE}/${kind}?${params.toString()}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const outcome = outcomeFor(status);
    if (outcome !== 'accepted') console.warn(`garmin backfill ${kind} ${String(status)} ${outcome}`);
    return outcome;
  } catch (error) {
    console.warn(`garmin backfill ${kind} error ${String(error)}`);
    return 'failed';
  }
}

export async function backfillWindows(accessToken: string, kind: BackfillKind, windows: BackfillWindow[]): Promise<BackfillOutcome[]> {
  const outcomes: BackfillOutcome[] = [];
  for (const window of windows) {
    const outcome = await requestBackfill(accessToken, kind, window);
    outcomes.push(outcome);
    if (outcome === 'bad_request' || outcome === 'not_allowed' || outcome === 'unauthorized') break;
  }
  return outcomes;
}

export async function initialGarminBackfill(accessToken: string, nowSeconds: number, days: number): Promise<void> {
  const start = nowSeconds - days * DAY_SECONDS;
  await backfillWindows(accessToken, 'activities', splitRange(start, nowSeconds, days * DAY_SECONDS));
  await backfillWindows(accessToken, 'activityDetails', splitRange(start, nowSeconds, DAY_SECONDS));
}
