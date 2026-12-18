import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { metricColumns } from './activityRow.ts';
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

async function fillColumn(admin: SupabaseClient, activityId: string, column: 'route' | 'splits' | 'laps', value: unknown[]): Promise<void> {
  if (value.length === 0) return;
  const { error } = await admin
    .from('activities')
    .update({ [column]: value })
    .eq('id', activityId)
    .is(column, null);
  if (error !== null) throw new Error(`${column} update failed: ${error.message}`);
}

async function fillMetrics(admin: SupabaseClient, activityId: string, details: ActivityDetails): Promise<void> {
  const present = Object.entries(metricColumns(details.activity?.metrics)).filter(([, value]) => value !== null);
  if (present.length === 0) return;
  const { error } = await admin.from('activities').update(Object.fromEntries(present)).eq('id', activityId);
  if (error !== null) throw new Error(`metrics update failed: ${error.message}`);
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
  await upsertSamples(admin, connection, activityId, details);
  await fillColumn(admin, activityId, 'splits', details.splits);
  await fillColumn(admin, activityId, 'route', details.route);
  await fillColumn(admin, activityId, 'laps', details.laps);
  await fillMetrics(admin, activityId, details);
  return true;
}
