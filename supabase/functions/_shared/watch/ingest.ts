import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { endedAt, isStorableActivity, toActivityRow } from './activityRow.ts';
import { overlapsAny, type Span } from './overlap.ts';
import type { Connection, NormalizedActivity } from './types.ts';

const MS_PER_DAY = 86400000;

interface SpanRow {
  started_at: string;
  ended_at: string;
}

async function otherSourceSpans(admin: SupabaseClient, connection: Connection, span: Span): Promise<Span[]> {
  const { data, error } = await admin
    .from('activities')
    .select('started_at,ended_at')
    .eq('user_id', connection.userId)
    .neq('source', connection.provider)
    .gte('started_at', new Date(span.start.getTime() - MS_PER_DAY).toISOString())
    .lte('started_at', new Date(span.end.getTime() + MS_PER_DAY).toISOString())
    .returns<SpanRow[]>();
  if (error !== null) throw new Error(`overlap lookup failed: ${error.message}`);
  return (data ?? []).map((row) => ({ start: new Date(row.started_at), end: new Date(row.ended_at) }));
}

export async function storeActivity(
  admin: SupabaseClient,
  connection: Connection,
  activity: NormalizedActivity,
): Promise<boolean> {
  if (!isStorableActivity(activity)) return false;
  const span: Span = { start: activity.startedAt, end: endedAt(activity) };
  if (overlapsAny(span, await otherSourceSpans(admin, connection, span))) return false;
  const { data, error } = await admin
    .from('activities')
    .upsert(toActivityRow(activity, connection.provider, connection.userId), {
      onConflict: 'user_id,source,external_id',
      ignoreDuplicates: true,
    })
    .select('id');
  if (error !== null) throw new Error(`activity upsert failed: ${error.message}`);
  return Array.isArray(data) && data.length > 0;
}
