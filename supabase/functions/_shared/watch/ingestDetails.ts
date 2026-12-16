import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { storeActivity } from './ingest.ts';
import type { ActivityDetails, Connection } from './types.ts';

const SAMPLE_BATCH = 1000;

async function findActivityId(admin: SupabaseClient, connection: Connection, externalId: string): Promise<string | null> {
  const { data, error } = await admin
    .from('activities')
    .select('id')
    .eq('user_id', connection.userId)
    .eq('source', connection.provider)
    .eq('external_id', externalId)
    .maybeSingle<{ id: string }>();
  if (error !== null) throw new Error(`activity lookup failed: ${error.message}`);
  return data?.id ?? null;
}

async function fillRouteAndSplits(admin: SupabaseClient, activityId: string, details: ActivityDetails): Promise<void> {
  if (details.route.length === 0 && details.splits.length === 0) return;
  const { error } = await admin
    .from('activities')
    .update({
      route: details.route.length > 0 ? details.route : null,
      splits: details.splits.length > 0 ? details.splits : null,
    })
    .eq('id', activityId)
    .is('route', null)
    .is('splits', null);
  if (error !== null) throw new Error(`route update failed: ${error.message}`);
}

async function upsertSamples(
  admin: SupabaseClient,
  connection: Connection,
  activityId: string,
  details: ActivityDetails,
): Promise<void> {
  for (let start = 0; start < details.samples.length; start += SAMPLE_BATCH) {
    const rows = details.samples
      .slice(start, start + SAMPLE_BATCH)
      .map((sample) => ({ ...sample, activity_id: activityId, user_id: connection.userId }));
    const { error } = await admin.from('activity_samples').upsert(rows, { onConflict: 'activity_id,t_offset_s' });
    if (error !== null) throw new Error(`samples upsert failed: ${error.message}`);
  }
}

export async function storeDetails(
  admin: SupabaseClient,
  connection: Connection,
  details: ActivityDetails,
): Promise<boolean> {
  if (details.activity !== null) await storeActivity(admin, connection, details.activity);
  const activityId = await findActivityId(admin, connection, details.externalId);
  if (activityId === null) return false;
  await fillRouteAndSplits(admin, activityId, details);
  await upsertSamples(admin, connection, activityId, details);
  return true;
}
