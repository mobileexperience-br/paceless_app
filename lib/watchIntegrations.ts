import * as Linking from 'expo-linking';
import { errorCodeOf } from '@/lib/functionErrorCode';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import { failureFromCode, parseConnections } from '@/lib/watchParse';
import type { WatchConnection, WatchFailure, WatchProvider, WatchResult } from '@/types/watch';

export const WATCH_INTEGRATIONS_ENABLED = process.env.EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED === 'true';

const FUNCTION_TIMEOUT_MS = 20000;

function failed(failure: WatchFailure): WatchResult {
  return { ok: false, failure };
}

async function failureOf(error: unknown): Promise<WatchFailure> {
  const code = await errorCodeOf(error);
  if (code !== null) return failureFromCode(code);
  const context = typeof error === 'object' && error !== null && 'context' in error;
  return context ? 'unknown' : 'offline';
}

async function invoke(name: string, body: Record<string, unknown>): Promise<{ data: unknown; failure: WatchFailure | null }> {
  if (!supabase) return { data: null, failure: 'unknown' };
  try {
    const response = await withTimeout(supabase.functions.invoke(name, { body }), FUNCTION_TIMEOUT_MS);
    if (response.error) return { data: null, failure: await failureOf(response.error) };
    return { data: response.data, failure: null };
  } catch {
    return { data: null, failure: 'offline' };
  }
}

export async function fetchWatchConnections(): Promise<WatchConnection[]> {
  if (!supabase) throw new Error('Serviço não configurado.');
  const response = await withTimeout(supabase.rpc('my_watch_connections'));
  if (response.error) throw new Error(response.error.message);
  return parseConnections(response.data);
}

function urlOf(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !('url' in data)) return null;
  return typeof data.url === 'string' ? data.url : null;
}

export async function connectWatch(provider: WatchProvider): Promise<WatchResult> {
  const { data, failure } = await invoke('watch-oauth-start', { provider });
  if (failure !== null) return failed(failure);
  const url = urlOf(data);
  if (url === null) return failed('unknown');
  try {
    await Linking.openURL(url);
    return { ok: true };
  } catch {
    return failed('unknown');
  }
}

export async function disconnectWatch(provider: WatchProvider, deleteImported: boolean): Promise<WatchResult> {
  const { failure } = await invoke('watch-disconnect', { provider, deleteImported });
  return failure === null ? { ok: true } : failed(failure);
}

export async function sendWorkoutToWatch(
  userPlanWorkoutId: string,
  provider: WatchProvider,
  today: string,
): Promise<WatchResult> {
  const { failure } = await invoke('watch-send-workout', { userPlanWorkoutId, provider, today });
  return failure === null ? { ok: true } : failed(failure);
}
