import { createClient } from 'jsr:@supabase/supabase-js@2';
import { timingSafeEqual } from '../_shared/timingSafeEqual.ts';
import { cancelOversizedBody, INVALID_BODY, readBody, TOO_LARGE_BODY } from '../_shared/plan/body.ts';
import { actionOf, fieldsOf, type CorraAction, type Fields } from '../_shared/corra/input.ts';
import { corsHeaders, CorraError, isFeatureEnabled, readConfig, respond, type Ctx } from './context.ts';
import { createEvent, joinEvent } from './events.ts';
import { postMessage } from './messages.ts';
import { sendInvite } from './invites.ts';
import { respondInvite } from './respond.ts';
import { report } from './report.ts';
import { verifyPhone } from './phone.ts';
import { dispatchReminders } from './reminders.ts';

interface AuthUser {
  id: string;
  phone: string | null;
  phoneConfirmed: boolean;
}

async function authenticate(request: Request, ctxBase: Omit<Ctx, 'userId'>): Promise<AuthUser> {
  const authorization = request.headers.get('Authorization');
  if (!authorization) throw new CorraError(401, 'unauthorized');
  const userClient = createClient(ctxBase.config.url, ctxBase.config.anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) throw new CorraError(401, 'unauthorized');
  return {
    id: data.user.id,
    phone: data.user.phone ?? null,
    phoneConfirmed: Boolean(data.user.phone_confirmed_at),
  };
}

function isCron(request: Request, secret: string): boolean {
  return secret !== '' && timingSafeEqual(request.headers.get('x-corra-secret') ?? '', secret);
}

async function route(action: CorraAction, ctx: Ctx, fields: Fields, user: AuthUser): Promise<Record<string, unknown>> {
  switch (action) {
    case 'create_event':
      return createEvent(ctx, fields);
    case 'join_event':
      return joinEvent(ctx, fields);
    case 'post_message':
      return postMessage(ctx, fields);
    case 'send_invite':
      return sendInvite(ctx, fields);
    case 'respond_invite':
      return respondInvite(ctx, fields);
    case 'report':
      return report(ctx, fields);
    case 'verify_phone':
      return verifyPhone(ctx, user.phone, user.phoneConfirmed);
    case 'dispatch_reminders':
      throw new CorraError(401, 'unauthorized');
  }
}

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' });
  if (!isFeatureEnabled()) return respond(403, { error: 'feature_disabled' });
  if (cancelOversizedBody(request)) return respond(413, { error: 'payload_too_large' });
  const config = readConfig();
  if (!config) return respond(500, { error: 'not_configured' });

  const body = await readBody(request);
  if (body === TOO_LARGE_BODY) return respond(413, { error: 'payload_too_large' });
  if (body === INVALID_BODY) return respond(400, { error: 'invalid_body' });
  const fields = fieldsOf(body);
  const action = actionOf(fields);
  if (!action) return respond(400, { error: 'invalid_body' });

  const admin = createClient(config.url, config.serviceRoleKey, { auth: { persistSession: false } });
  const base = { admin, now: new Date(), config };
  if (action === 'dispatch_reminders') {
    if (!isCron(request, config.cronSecret)) return respond(401, { error: 'unauthorized' });
    return respond(200, await dispatchReminders({ ...base, userId: '' }));
  }
  const user = await authenticate(request, base);
  return respond(200, await route(action, { ...base, userId: user.id }, fields, user));
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch (error) {
    if (error instanceof CorraError) return respond(error.status, { error: error.code });
    return respond(500, { error: 'unexpected' });
  }
});
