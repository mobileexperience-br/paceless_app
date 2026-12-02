import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { timingSafeEqual } from '../_shared/timingSafeEqual.ts';
import { brazilToday, runWeekly } from '../_shared/adapt/run.ts';
import type { AdaptStore } from '../_shared/adapt/run.ts';

interface Config {
  url: string;
  serviceRoleKey: string;
  secret: string;
}

function respond(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function readConfig(): Config | null {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const secret = Deno.env.get('ADAPT_CRON_SECRET');
  if (!url || !serviceRoleKey || !secret) return null;
  return { url, serviceRoleKey, secret };
}

function isAuthorized(request: Request, config: Config): boolean {
  return timingSafeEqual(request.headers.get('x-cron-secret') ?? '', config.secret);
}

function isUserId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function storeFor(client: SupabaseClient): AdaptStore {
  return {
    async dueUsers(today) {
      const { data, error } = await client.rpc('adapt_due_users', { p_today: today });
      if (error) throw new Error(error.message);
      return Array.isArray(data) ? data.filter(isUserId) : [];
    },
    async snapshot(userId, today) {
      const { data, error } = await client.rpc('adapt_week_snapshot', { p_user: userId, p_today: today });
      if (error) throw new Error(error.message);
      return data;
    },
    async apply(userId, today, verdict, reason, inputs) {
      const { data, error } = await client.rpc('apply_plan_adjustment', {
        p_user: userId,
        p_today: today,
        p_verdict: verdict,
        p_reason: reason,
        p_inputs: inputs,
      });
      if (error) throw new Error(error.message);
      const status = typeof data === 'object' && data !== null ? Reflect.get(data, 'status') : null;
      return typeof status === 'string' ? status : 'unknown';
    },
  };
}

async function handle(request: Request): Promise<Response> {
  if (request.method !== 'POST') return respond(405, { error: 'Method not allowed' });
  const config = readConfig();
  if (!config) return respond(500, { error: 'Function is not configured' });
  if (!isAuthorized(request, config)) return respond(401, { error: 'Unauthorized' });

  const client = createClient(config.url, config.serviceRoleKey, { auth: { persistSession: false } });
  const summary = await runWeekly(storeFor(client), brazilToday(new Date()));
  return respond(200, { success: true, ...summary });
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch {
    return respond(500, { error: 'Internal error' });
  }
});
