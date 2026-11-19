import type { SupabaseClient } from '@supabase/supabase-js';
import { CorraApiError } from '@/lib/corraApi';
import { corraJuntoEnabled } from '@/lib/featureFlags';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';

interface Result {
  data: unknown;
  error: { message: string } | null;
}

export function corraClient(): SupabaseClient {
  if (!corraJuntoEnabled) throw new CorraApiError('feature_disabled');
  if (!supabase) throw new CorraApiError('unexpected');
  return supabase;
}

export async function run(query: PromiseLike<Result>): Promise<unknown> {
  let result: Result;
  try {
    result = await withTimeout(query);
  } catch {
    throw new CorraApiError('offline');
  }
  if (result.error) {
    const message = result.error.message;
    if (message.includes('rate_limited')) throw new CorraApiError('rate_limited');
    if (message.includes('not_adult')) throw new CorraApiError('not_adult');
    throw new CorraApiError('unexpected');
  }
  return result.data;
}
