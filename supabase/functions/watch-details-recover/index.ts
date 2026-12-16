import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { adminClient } from '../_shared/watch/clients.ts';
import { json } from '../_shared/watch/config.ts';
import { findByUser, usableConnection } from '../_shared/watch/connections.ts';
import { backfillWindows, windowsAround, type BackfillOutcome } from '../_shared/watch/garminBackfill.ts';
import { timingSafeEqual } from '../_shared/timingSafeEqual.ts';

const MAX_USERS = 5;

interface Candidate {
  activity_id: string;
  user_id: string;
  started_at: string;
}

function isAuthorized(request: Request): boolean {
  const expected = Deno.env.get('WATCH_RECOVER_SECRET') ?? '';
  if (expected === '') return false;
  return timingSafeEqual(request.headers.get('x-recover-secret') ?? '', expected);
}

function groupByUser(rows: Candidate[]): Map<string, Candidate[]> {
  const groups = new Map<string, Candidate[]>();
  for (const row of rows) groups.set(row.user_id, [...(groups.get(row.user_id) ?? []), row]);
  return groups;
}

function summarize(outcomes: BackfillOutcome[]): string {
  if (outcomes.includes('accepted')) return 'accepted';
  return outcomes[outcomes.length - 1] ?? 'skipped';
}

async function recoverUser(admin: SupabaseClient, userId: string, rows: Candidate[]): Promise<string> {
  let outcome = 'no_connection';
  try {
    const found = await findByUser(admin, userId, 'garmin');
    if (found !== null) {
      const connection = await usableConnection(admin, found);
      const starts = rows.map((row) => Math.floor(new Date(row.started_at).getTime() / 1000));
      outcome = summarize(await backfillWindows(connection.accessToken, 'activityDetails', windowsAround(starts)));
    }
  } catch (error) {
    outcome = 'connection_error';
    console.warn(`recover ${userId} ${String(error)}`);
  }
  const { error } = await admin.rpc('record_backfill_attempts', {
    p_activity_ids: rows.map((row) => row.activity_id),
    p_outcome: outcome,
  });
  if (error !== null) console.warn(`record attempts failed: ${error.message}`);
  return outcome;
}

async function handle(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  if (!isAuthorized(request)) return json(401, { error: 'unauthorized' });
  const admin = adminClient();
  if (!admin) return json(500, { error: 'not_configured' });
  const { data, error } = await admin.rpc('garmin_details_candidates', { p_max_users: MAX_USERS });
  if (error !== null) return json(500, { error: 'candidates_failed' });
  const groups = groupByUser(Array.isArray(data) ? (data as Candidate[]) : []);
  const results: Record<string, number> = {};
  for (const [userId, rows] of groups) {
    const outcome = await recoverUser(admin, userId, rows);
    results[outcome] = (results[outcome] ?? 0) + 1;
  }
  console.log(`watch-details-recover users=${String(groups.size)} ${JSON.stringify(results)}`);
  return json(200, { users: groups.size, results });
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch {
    return json(500, { error: 'unexpected_error' });
  }
});
