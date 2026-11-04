import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { timingSafeEqual } from '../_shared/timingSafeEqual.ts';

const ENTITLEMENT = 'premium';
const FOREIGN_KEY_VIOLATION = '23503';
const LOOKUP_TIMEOUT_MS = 8000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RevenueCatEvent {
  type?: string;
  app_user_id?: string;
  transferred_from?: string[];
  transferred_to?: string[];
  entitlement_ids?: string[] | null;
  expiration_at_ms?: number | null;
  event_timestamp_ms?: number | null;
}

interface WebhookPayload {
  event?: RevenueCatEvent;
}

interface SubscriberResponse {
  subscriber?: {
    entitlements?: Record<string, { expires_date?: string | null } | undefined>;
  };
}

interface Entitlement {
  userId: string;
  expiresAtMs: number | null;
  isActive: boolean;
  eventMs: number;
}

function respond(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function isActive(type: string | undefined, expiresAtMs: number | null): boolean {
  if (type === 'EXPIRATION') {
    return false;
  }
  return expiresAtMs === null || expiresAtMs > Date.now();
}

async function fetchEntitlement(userId: string, eventMs: number): Promise<Entitlement | null> {
  const secret = Deno.env.get('REVENUECAT_SECRET_KEY');
  if (!secret) {
    return null;
  }
  const response = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`,
    { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) },
  );
  if (!response.ok) {
    return null;
  }
  const body = (await response.json()) as SubscriberResponse;
  const info = body.subscriber?.entitlements?.[ENTITLEMENT];
  if (!info) {
    return { userId, expiresAtMs: null, isActive: false, eventMs };
  }
  const expiresAtMs = info.expires_date ? Date.parse(info.expires_date) : null;
  return { userId, expiresAtMs, isActive: isActive(undefined, expiresAtMs), eventMs };
}

async function resolveEntitlements(event: RevenueCatEvent): Promise<Entitlement[]> {
  if (event.type === 'TRANSFER') {
    const targets = [...(event.transferred_from ?? []), ...(event.transferred_to ?? [])].filter(
      (id) => UUID_PATTERN.test(id),
    );
    const eventMs = event.event_timestamp_ms ?? Date.now();
    const results = await Promise.all(targets.map((id) => fetchEntitlement(id, eventMs)));
    if (results.some((item) => item === null)) {
      throw new Error('Entitlement lookup failed');
    }
    return results.filter((item): item is Entitlement => item !== null);
  }
  const userId = event.app_user_id;
  if (!userId || !UUID_PATTERN.test(userId)) {
    return [];
  }
  if (!event.entitlement_ids?.includes(ENTITLEMENT)) {
    return [];
  }
  const expiresAtMs = event.expiration_at_ms ?? null;
  const eventMs = event.event_timestamp_ms ?? Date.now();
  return [{ userId, expiresAtMs, isActive: isActive(event.type, expiresAtMs), eventMs }];
}

async function saveEntitlement(client: SupabaseClient, item: Entitlement): Promise<boolean> {
  const fields = {
    is_active: item.isActive,
    expires_at: item.expiresAtMs === null ? null : new Date(item.expiresAtMs).toISOString(),
    updated_at: new Date().toISOString(),
    event_timestamp_ms: item.eventMs,
  };
  const { error: updateError } = await client
    .from('subscriptions')
    .update(fields)
    .eq('user_id', item.userId)
    .eq('entitlement', ENTITLEMENT)
    .or(`event_timestamp_ms.is.null,event_timestamp_ms.lt.${String(item.eventMs)}`);
  if (updateError) throw updateError;
  const { error: insertError } = await client
    .from('subscriptions')
    .upsert(
      { user_id: item.userId, entitlement: ENTITLEMENT, ...fields },
      { onConflict: 'user_id,entitlement', ignoreDuplicates: true },
    );
  if (insertError?.code === FOREIGN_KEY_VIOLATION) {
    console.warn('[revenuecat-webhook] usuário inexistente, evento ignorado', item.userId);
    return false;
  }
  if (insertError) throw insertError;
  return true;
}

async function handle(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return respond(405, { error: 'Method not allowed' });
  }

  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const expected = Deno.env.get('REVENUECAT_WEBHOOK_AUTH');

  if (!url || !serviceRoleKey || !expected) {
    return respond(500, { error: 'Function is not configured' });
  }
  if (!timingSafeEqual(request.headers.get('Authorization') ?? '', expected)) {
    return respond(401, { error: 'Unauthorized' });
  }

  let payload: WebhookPayload;
  try {
    payload = (await request.json()) as WebhookPayload;
  } catch {
    return respond(400, { error: 'Invalid JSON' });
  }
  if (!payload.event) {
    return respond(400, { error: 'Invalid payload' });
  }

  let entitlements: Entitlement[];
  try {
    entitlements = await resolveEntitlements(payload.event);
  } catch {
    return respond(503, { error: 'Entitlement lookup failed' });
  }
  if (entitlements.length === 0) {
    return respond(200, { ignored: true });
  }

  const adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });
  try {
    let anySaved = false;
    for (const item of entitlements) {
      if (await saveEntitlement(adminClient, item)) anySaved = true;
    }
    if (!anySaved) return respond(200, { ignored: true });
  } catch {
    return respond(500, { error: 'Could not save subscription' });
  }

  return respond(200, { success: true });
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch {
    return respond(500, { error: 'Unexpected error' });
  }
});
