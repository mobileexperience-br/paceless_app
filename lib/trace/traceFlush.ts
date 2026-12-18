import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { supabase } from '@/lib/supabase';
import { isTracing, traceBuffer, traceMode, traceSessionId, traceSettings } from './trace';
import { parseLevel, nextDelay } from './traceRules';
import { persistTraceBuffer, saveTraceSettings, traceInstallId } from './traceStorage';

export const TRACE_INGEST_PATH = '/functions/v1/trace-ingest';
const BATCH_SIZE = 200;
const rawFetch: typeof fetch = globalThis.fetch.bind(globalThis);

let failures = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let sending = false;

function deviceModel(): string | null {
  if (Platform.OS !== 'android') return null;
  const constants = Platform.constants as { Brand?: string; Model?: string };
  return [constants.Brand, constants.Model].filter(Boolean).join(' ').slice(0, 64) || null;
}

function sessionInfo(installId: string): Record<string, string | null> {
  return {
    session_id: traceSessionId(),
    install_id: installId,
    platform: Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web',
    os_version: String(Platform.Version),
    device_model: deviceModel(),
    app_version: Constants.expoConfig?.version ?? '0.0.0',
    runtime_version: Updates.runtimeVersion,
    update_id: Updates.updateId,
    mode: traceMode(),
  };
}

async function authorization(anonKey: string): Promise<string> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  return `Bearer ${data.session?.access_token ?? anonKey}`;
}

function applyResponse(body: unknown): void {
  if (typeof body !== 'object' || body === null) return;
  const source = body as Record<string, unknown>;
  const level = parseLevel(source['level']);
  const sampleRate = source['sample_rate'];
  const flushMs = source['flush_ms'];
  if (!level || typeof sampleRate !== 'number' || typeof flushMs !== 'number') return;
  void saveTraceSettings({ level, sampleRate, flushMs });
}

export async function flushTraces(): Promise<boolean> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const installId = traceInstallId();
  if (sending || !url || !anonKey || !installId || !isTracing() || traceBuffer.size() === 0) return true;
  sending = true;
  const batch = traceBuffer.take(BATCH_SIZE);
  try {
    const response = await rawFetch(`${url}${TRACE_INGEST_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey, Authorization: await authorization(anonKey) },
      body: JSON.stringify({ session: sessionInfo(installId), events: batch }),
    });
    if (response.status >= 500 || response.status === 429) throw new Error(String(response.status));
    applyResponse(await response.json().catch(() => null));
    void persistTraceBuffer();
    return true;
  } catch {
    traceBuffer.restore(batch);
    return false;
  } finally {
    sending = false;
  }
}

function schedule(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    void flushTraces().then((ok) => {
      failures = ok ? 0 : failures + 1;
      schedule();
    });
  }, nextDelay(traceSettings().flushMs, failures));
}

export function startTraceFlush(): () => void {
  schedule();
  const subscription = AppState.addEventListener('change', (next) => {
    if (next === 'active') {
      schedule();
      return;
    }
    void persistTraceBuffer();
    void flushTraces();
  });
  return () => {
    if (timer) clearTimeout(timer);
    timer = null;
    subscription.remove();
  };
}
