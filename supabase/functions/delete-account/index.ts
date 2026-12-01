import { createClient } from 'jsr:@supabase/supabase-js@2';
import { disconnectAll } from '../_shared/watch/disconnect.ts';
import { deleteRevenueCatSubscriber } from './revenueCat.ts';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const USER_NOT_FOUND = 'user_not_found';

interface AuthFailure {
  status?: number;
  code?: string;
}

function isMissingUser(failure: AuthFailure): boolean {
  return failure.code === USER_NOT_FOUND || failure.status === 404;
}

interface ResponseBody {
  error?: string;
  success?: boolean;
}

function respond(status: number, body: ResponseBody): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return respond(405, { error: 'Method not allowed' });
  }

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('Authorization');

  if (!url || !anonKey || !serviceRoleKey) {
    return respond(500, { error: 'Function is not configured' });
  }
  if (!authorization) {
    return respond(401, { error: 'Unauthorized' });
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data, error: userError } = await userClient.auth.getUser();
  if (userError && isMissingUser(userError)) {
    return respond(410, { error: USER_NOT_FOUND });
  }
  if (userError || !data.user) {
    return respond(401, { error: 'Unauthorized' });
  }

  const adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false },
  });
  const folder = data.user.id;
  const { data: files, error: listError } = await adminClient.storage
    .from('avatars')
    .list(folder, { limit: 1000 });
  if (listError) {
    return respond(500, { error: 'Could not delete account' });
  }
  if (files.length > 0) {
    const { error: removeError } = await adminClient.storage
      .from('avatars')
      .remove(files.map((file) => `${folder}/${file.name}`));
    if (removeError) {
      return respond(500, { error: 'Could not delete account' });
    }
  }

  await disconnectAll(adminClient, data.user.id).catch(() => undefined);

  const revenueCat = await deleteRevenueCatSubscriber(data.user.id, Deno.env.get('REVENUECAT_SECRET_KEY'));
  if (revenueCat !== 'deleted') {
    console.warn(`[delete-account] RevenueCat subscriber not removed (${revenueCat}); deleting account anyway`);
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(data.user.id);
  if (deleteError) {
    if (isMissingUser(deleteError)) return respond(410, { error: USER_NOT_FOUND });
    return respond(500, { error: 'Could not delete account' });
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
