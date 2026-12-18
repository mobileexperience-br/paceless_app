import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { applyTraceSettings, DEFAULT_SETTINGS, setTraceConsentState, traceBuffer, traceConsent } from './trace';
import { parseLevel } from './traceRules';
import type { TraceEvent, TraceSettings } from './traceTypes';

const CONSENT_KEY = 'paceless:trace-consent';
const INSTALL_KEY = 'paceless:trace-install-id';
const SETTINGS_KEY = 'paceless:trace-settings';
const BUFFER_KEY = 'paceless:trace-buffer';
const PERSIST_INTERVAL_MS = 5000;
const PERSIST_THRESHOLD = 100;

let installId: string | null = null;
let lastPersist = 0;
let pending = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
let consentSnapshot = true;
let loaded = false;

function isEvent(value: unknown): value is TraceEvent {
  return typeof value === 'object' && value !== null && 'kind' in value && 'name' in value && 'occurred_at' in value;
}

function parseSettings(raw: string | null): TraceSettings {
  if (!raw) return DEFAULT_SETTINGS;
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) return DEFAULT_SETTINGS;
  const source = parsed as Record<string, unknown>;
  const level = parseLevel(source['level']);
  const sampleRate = source['sampleRate'];
  const flushMs = source['flushMs'];
  return {
    level: level ?? DEFAULT_SETTINGS.level,
    sampleRate: typeof sampleRate === 'number' ? sampleRate : DEFAULT_SETTINGS.sampleRate,
    flushMs: typeof flushMs === 'number' ? flushMs : DEFAULT_SETTINGS.flushMs,
  };
}

export async function loadTraceStorage(): Promise<void> {
  try {
    const entries = await AsyncStorage.multiGet([CONSENT_KEY, INSTALL_KEY, SETTINGS_KEY, BUFFER_KEY]);
    const value = (key: string): string | null => entries.find(([name]) => name === key)?.[1] ?? null;
    installId = value(INSTALL_KEY);
    if (!installId) {
      installId = randomUUID();
      await AsyncStorage.setItem(INSTALL_KEY, installId);
    }
    applyTraceSettings(parseSettings(value(SETTINGS_KEY)));
    const consent = value(CONSENT_KEY) !== 'false';
    setTraceConsentState(consent);
    consentSnapshot = consent;
    loaded = true;
    listeners.forEach((listener) => {
      listener();
    });
    const stored = value(BUFFER_KEY);
    if (!consent) await AsyncStorage.removeItem(BUFFER_KEY);
    if (consent && stored) {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) traceBuffer.restore(parsed.filter(isEvent));
    }
  } catch {
    return;
  }
}

export function traceInstallId(): string | null {
  return installId;
}

export async function persistTraceBuffer(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  pending = 0;
  lastPersist = Date.now();
  try {
    if (!loaded) return;
    if (!traceConsent()) {
      await AsyncStorage.removeItem(BUFFER_KEY);
      return;
    }
    await AsyncStorage.setItem(BUFFER_KEY, JSON.stringify(traceBuffer.snapshot()));
  } catch {
    return;
  }
}

export function scheduleTracePersist(): void {
  pending += 1;
  if (pending >= PERSIST_THRESHOLD) {
    void persistTraceBuffer();
    return;
  }
  if (timer) return;
  const wait = Math.max(0, PERSIST_INTERVAL_MS - (Date.now() - lastPersist));
  timer = setTimeout(() => {
    void persistTraceBuffer();
  }, wait);
}

export async function saveTraceSettings(settings: TraceSettings): Promise<void> {
  applyTraceSettings(settings);
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    return;
  }
}

export async function setTraceConsent(consent: boolean): Promise<void> {
  setTraceConsentState(consent);
  consentSnapshot = consent;
  listeners.forEach((listener) => {
    listener();
  });
  try {
    await AsyncStorage.setItem(CONSENT_KEY, consent ? 'true' : 'false');
    if (!consent) await AsyncStorage.removeItem(BUFFER_KEY);
  } catch {
    return;
  }
}

export function subscribeTraceConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function traceConsentSnapshot(): boolean {
  return consentSnapshot;
}
