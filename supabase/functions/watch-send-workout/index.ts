import { adminClient, authenticatedUserId } from '../_shared/watch/clients.ts';
import { findByUser, markReconnect, usableConnection } from '../_shared/watch/connections.ts';
import { corsHeaders, json, notConfigured } from '../_shared/watch/config.ts';
import { toPlannedWorkout, type WorkoutSourceRow } from '../_shared/watch/plannedWorkout.ts';
import { getProvider, isProviderId } from '../_shared/watch/registry.ts';
import { ProviderError } from '../_shared/watch/types.ts';

interface RequestBody {
  userPlanWorkoutId?: unknown;
  provider?: unknown;
  today?: unknown;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const errorStatus: Record<string, number> = {
  reconnect_required: 409,
  permission_missing: 412,
  polar_consent: 403,
  upstream: 502,
};

async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const userId = await authenticatedUserId(request);
  if (userId === null) return json(401, { error: 'unauthorized' });
  const body = (await request.json().catch(() => null)) as RequestBody | null;
  const workoutId = body?.userPlanWorkoutId;
  if (!isProviderId(body?.provider) || typeof workoutId !== 'string' || !UUID_PATTERN.test(workoutId)) {
    return json(400, { error: 'invalid_request' });
  }
  const provider = getProvider(body.provider);
  if (!provider.isConfigured()) return notConfigured();
  if (provider.sendWorkout === null) return json(501, { error: 'export_not_supported' });
  const admin = adminClient();
  if (!admin) return json(500, { error: 'function_not_configured' });

  const today =
    typeof body.today === 'string' && DATE_PATTERN.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const { data } = await admin
    .from('user_plan_workouts')
    .select('id,scheduled_date,status,plan_workouts(title,kind,zone,target_duration_minutes,target_distance_meters,steps)')
    .eq('id', workoutId)
    .eq('user_id', userId)
    .maybeSingle<WorkoutSourceRow>();
  const planned = toPlannedWorkout(data, today);
  if ('rejection' in planned) return json(422, { error: planned.rejection });

  const stored = await findByUser(admin, userId, provider.id);
  if (stored === null) return json(409, { error: 'not_connected' });
  try {
    const connection = await usableConnection(admin, stored);
    const { data: previous } = await admin
      .from('watch_workout_exports')
      .select('external_workout_id')
      .eq('user_plan_workout_id', workoutId)
      .eq('provider', provider.id)
      .maybeSingle<{ external_workout_id: string }>();
    const result = await provider.sendWorkout(connection, planned.workout, previous?.external_workout_id ?? null);
    await admin.from('watch_workout_exports').upsert(
      {
        user_id: userId,
        user_plan_workout_id: workoutId,
        provider: provider.id,
        external_workout_id: result.externalWorkoutId,
        external_schedule_id: result.externalScheduleId,
        sent_at: new Date().toISOString(),
      },
      { onConflict: 'user_plan_workout_id,provider' },
    );
    return json(200, { status: 'sent', provider: provider.id });
  } catch (error) {
    if (error instanceof ProviderError) {
      if (error.code === 'reconnect_required') await markReconnect(admin, stored);
      return json(errorStatus[error.code] ?? 502, { error: error.code });
    }
    return json(502, { error: 'upstream' });
  }
}

Deno.serve(async (request: Request): Promise<Response> => {
  try {
    return await handle(request);
  } catch {
    return json(500, { error: 'unexpected_error' });
  }
});
