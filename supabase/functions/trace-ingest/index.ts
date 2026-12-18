import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { adminClient, authenticatedUserId } from '../_shared/watch/clients.ts';
import { corsHeaders, json } from '../_shared/watch/config.ts';
import {
  flushMsFor,
  MAX_BODY_BYTES,
  MAX_EVENTS,
  parseSession,
  remainingQuota,
  resolveLevel,
  toRow,
  type TraceConfig,
  type TraceOverride,
  type TraceRow,
} from '../_shared/trace/ingest.ts';

const HOURLY_EVENTS_PER_INSTALL = 6000;
const CONFIG_TTL_MS = 60000;
const MAX_LINKED = 5000;

class UnavailableError extends Error {}

const linked = new Set<string>();

let cachedConfig: { value: TraceConfig | null; at: number } | null = null;

async function loadConfig(admin: SupabaseClient): Promise<TraceConfig | null> {
  if (cachedConfig && Date.now() - cachedConfig.at < CONFIG_TTL_MS) return cachedConfig.value;
  const { data, error } = await admin.from('trace_config').select('enabled, default_level, sample_rate, max_events_per_session').maybeSingle();
  if (error) throw new UnavailableError('config');
  cachedConfig = { value: (data as TraceConfig | null) ?? null, at: Date.now() };
  return cachedConfig.value;
}

async function loadOverride(admin: SupabaseClient, userId: string | null): Promise<TraceOverride | null> {
  if (!userId) return null;
  const { data, error } = await admin.from('trace_overrides').select('level, expires_at').eq('user_id', userId).maybeSingle();
  if (error) throw new UnavailableError('override');
  return (data as TraceOverride | null) ?? null;
}

async function countSince(admin: SupabaseClient, column: string, value: string, since: Date | null): Promise<number> {
  let query = admin.from('app_traces').select('id', { count: 'exact', head: true }).eq(column, value);
  if (since) query = query.gte('created_at', since.toISOString());
  const { count, error } = await query;
  if (error || count === null) throw new UnavailableError('quota');
  return count;
}

async function linkInstall(admin: SupabaseClient, installId: string, userId: string): Promise<void> {
  const key = `${installId}:${userId}`;
  if (linked.has(key)) return;
  const { error } = await admin.rpc('link_install_traces', { p_install_id: installId, p_user_id: userId });
  if (error) {
    console.error('trace-ingest link failed', error.code);
    return;
  }
  if (linked.size >= MAX_LINKED) linked.clear();
  linked.add(key);
}

async function store(admin: SupabaseClient, rows: TraceRow[], config: TraceConfig, installId: string, sessionId: string): Promise<number> {
  const hourAgo = new Date(Date.now() - 3600000);
  const [hourly, perSession] = await Promise.all([
    countSince(admin, 'install_id', installId, hourAgo),
    countSince(admin, 'session_id', sessionId, null),
  ]);
  const allowed = Math.min(
    remainingQuota(HOURLY_EVENTS_PER_INSTALL, hourly, rows.length),
    remainingQuota(config.max_events_per_session, perSession, rows.length),
  );
  if (allowed === 0) return 0;
  const { error } = await admin.from('app_traces').insert(rows.slice(0, allowed));
  return error ? -1 : allowed;
}

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { error: 'payload_too_large' });
  const body = (() => {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  })();
  const session = parseSession(body?.['session']);
  const events = body?.['events'];
  if (!session || !Array.isArray(events)) return json(400, { error: 'invalid_batch' });
  const admin = adminClient();
  if (!admin) return json(500, { error: 'function_not_configured' });
  const userId = await authenticatedUserId(request);
  const config = await loadConfig(admin);
  const level = resolveLevel(config, await loadOverride(admin, userId), new Date());
  const settings = { level, sample_rate: config?.sample_rate ?? 0, flush_ms: flushMsFor(level) };
  if (level === 'off' || !config) return json(200, { ...settings, accepted: 0 });
  if (userId) await linkInstall(admin, session.install_id, userId);
  const rows = events
    .slice(0, MAX_EVENTS)
    .map((event: unknown) => toRow(session, event, userId))
    .filter((row): row is TraceRow => row !== null);
  const accepted = rows.length === 0 ? 0 : await store(admin, rows, config, session.install_id, session.session_id);
  if (accepted < 0) return json(500, { error: 'insert_failed' });
  return json(200, { ...settings, accepted });
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof UnavailableError) return json(503, { error: 'unavailable', stage: error.message });
    return json(500, { error: 'unexpected_error' });
  }
});
