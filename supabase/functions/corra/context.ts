import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-corra-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export type ErrorCode =
  | 'feature_disabled'
  | 'not_adult'
  | 'not_active'
  | 'verification_required'
  | 'event_full'
  | 'event_unavailable'
  | 'invite_unavailable'
  | 'limit_reached'
  | 'blocked'
  | 'content_rejected'
  | 'rate_limited'
  | 'invalid_body'
  | 'invalid_time'
  | 'different_city'
  | 'phone_missing'
  | 'phone_banned'
  | 'premium_required'
  | 'unauthorized'
  | 'not_configured'
  | 'unexpected';

export class CorraError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export interface Ctx {
  admin: SupabaseClient;
  userId: string;
  now: Date;
  config: CorraConfig;
}

export interface CorraConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  pushSecret: string;
  cronSecret: string;
  phonePepper: string;
}

export function respond(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function messageOf(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('message' in error)) return '';
  return typeof error.message === 'string' ? error.message : '';
}

export function unwrap<T>(result: { data: T | null; error: unknown }): T | null {
  if (result.error) {
    if (messageOf(result.error).includes('limit_reached')) throw new CorraError(429, 'limit_reached');
    throw new CorraError(500, 'unexpected');
  }
  return result.data;
}

export function countOf(result: { count: number | null; error: unknown }): number {
  if (result.error) throw new CorraError(500, 'unexpected');
  return result.count ?? 0;
}

export function readConfig(): CorraConfig | null {
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) return null;
  return {
    url,
    anonKey,
    serviceRoleKey,
    pushSecret: Deno.env.get('PUSH_FUNCTION_SECRET') ?? '',
    cronSecret: Deno.env.get('CORRA_CRON_SECRET') ?? '',
    phonePepper: Deno.env.get('CORRA_PHONE_PEPPER') ?? '',
  };
}

export function isFeatureEnabled(): boolean {
  return Deno.env.get('CORRA_JUNTO_ENABLED') === 'true';
}
