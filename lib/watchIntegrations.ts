import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { errorCodeOf } from '@/lib/functionErrorCode';
import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/timeout';
import { failureFromCode, parseConnections, parseReturn } from '@/lib/watchParse';
import { sessionResultCarriesReturn } from '@/lib/watchReturnGate';
import type {
  WatchConnection,
  WatchConnectResult,
  WatchFailure,
  WatchProvider,
  WatchResult,
  WatchReturn,
} from '@/types/watch';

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

function returnOf(url: string): WatchReturn | null {
  return parseReturn(Linking.parse(url).queryParams ?? {});
}

async function openAuthSession(url: string): Promise<WatchConnectResult> {
  const android = Platform.OS === 'android';
  if (android) await WebBrowser.warmUpAsync().catch((): undefined => undefined);
  try {
    const result = await WebBrowser.openAuthSessionAsync(url, Linking.createURL('watches'), {
      showInRecents: true,
      createTask: false,
    });
    const carries = sessionResultCarriesReturn(Platform.OS, result.type) && 'url' in result;
    return { ok: true, returned: carries ? returnOf(result.url) : null };
  } catch {
    return { ok: false, failure: 'unknown' };
  } finally {
    if (android) await WebBrowser.coolDownAsync().catch((): undefined => undefined);
  }
}

export async function connectWatch(provider: WatchProvider): Promise<WatchConnectResult> {
  const { data, failure } = await invoke('watch-oauth-start', { provider });
  if (failure !== null) return { ok: false, failure };
  const url = urlOf(data);
  if (url === null) return { ok: false, failure: 'unknown' };
  try {
    return await openAuthSession(url);
  } catch {
    return { ok: false, failure: 'unknown' };
  }
}

export async function disconnectWatch(provider: WatchProvider, deleteImported: boolean): Promise<WatchResult> {
  const { failure } = await invoke('watch-disconnect', { provider, deleteImported });
  return failure === null ? { ok: true } : failed(failure);
}

export async function sendWorkoutToWatch(
  userPlanWorkoutId: string,
  provider: WatchProvider,
): Promise<WatchResult> {
  const { failure } = await invoke('watch-send-workout', { userPlanWorkoutId, provider });
  return failure === null ? { ok: true } : failed(failure);
}
