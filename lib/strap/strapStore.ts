import { isUsableReading } from '@/lib/heartRate/heartRateFilter.ts';
import type { HeartRateReading } from '@/lib/heartRate/parseHeartRate.ts';
import { checkBlePermissions, startHeartRateSession } from '@/lib/platform/heartRateBle';
import type { SavedStrap } from '@/types/heartRate';
import { addToWindow, carryWindow, emptyWindow, READING_WINDOW_MS, windowSummary } from './readingWindow.ts';
import { statusEvent } from './statusEvent.ts';
import { reduceStrap, type StrapEvent } from './strapMachine.ts';
import { blockedByGiveUp, desiredTarget, gaveUpAfterAcquire, PROMOTE_GRACE_MS } from './strapHolds.ts';
import { initialSnapshot, sameView, type StrapHolder, type StrapSnapshot } from './strapSnapshot.ts';
import { hashDeviceId, traceStrap } from './strapTrace.ts';
import { viewOf } from './strapView.ts';

type ReadingListener = (reading: HeartRateReading, receivedAtMs: number) => void;
type DeviceIdListener = (strap: SavedStrap) => void;

interface ActiveSession {
  id: string;
  stop: () => void;
}

const TICK_MS = 1000;

let snapshot: StrapSnapshot = initialSnapshot;
let previewTarget: SavedStrap | null = null;
let session: ActiveSession | null = null;
let gaveUpId: string | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
let windowTimer: ReturnType<typeof setInterval> | null = null;
let promoteTimer: ReturnType<typeof setTimeout> | null = null;
let readingWindow = emptyWindow;
let onDeviceIdChanged: DeviceIdListener | null = null;
const holders = new Set<StrapHolder>();
const listeners = new Set<() => void>();
const readingListeners = new Set<ReadingListener>();

function hasStrap(): boolean {
  return snapshot.strap !== null || previewTarget !== null;
}

function commit(next: Partial<StrapSnapshot>): void {
  const merged = { ...snapshot, ...next };
  const view = viewOf(hasStrap(), merged.machine, merged.bpm, Date.now());
  snapshot = sameView(view, merged.view) ? merged : { ...merged, view };
  for (const listener of listeners) listener();
}

function dispatch(event: StrapEvent, extra: Partial<StrapSnapshot> = {}): void {
  const machine = reduceStrap(snapshot.machine, event);
  if (machine.state !== snapshot.machine.state) {
    traceStrap('ble.state', { from: snapshot.machine.state, to: machine.state, reason: event.type });
  }
  const view = viewOf(hasStrap(), machine, extra.bpm ?? snapshot.bpm, Date.now());
  const changed = machine !== snapshot.machine || !sameView(view, snapshot.view) || Object.keys(extra).length > 0;
  if (changed) commit({ ...extra, machine });
  if (machine.state === 'lost' && session !== null) {
    gaveUpId = session.id;
    closeSession();
  }
}

function flushWindow(): void {
  if (readingWindow.count > 0) traceStrap('ble.reading', windowSummary(readingWindow));
  readingWindow = carryWindow(readingWindow);
}

function onReading(sessionId: string, reading: HeartRateReading, at: number): void {
  if (session?.id !== sessionId) return;
  readingWindow = addToWindow(readingWindow, { bpm: reading.bpm, contact: reading.contact, rrCount: reading.rrMs.length, at });
  if (!isUsableReading(reading)) {
    if (reading.contact === 'lost') dispatch({ type: 'contactLost' });
    return;
  }
  dispatch({ type: 'reading', at }, { bpm: reading.bpm, readingDeviceId: sessionId });
  for (const listener of readingListeners) listener(reading, at);
}

function closeSession(): void {
  if (session === null) return;
  session.stop();
  session = null;
  if (ticker !== null) clearInterval(ticker);
  if (windowTimer !== null) clearInterval(windowTimer);
  ticker = null;
  windowTimer = null;
  flushWindow();
  readingWindow = emptyWindow;
}

function openSession(target: SavedStrap): void {
  const active: ActiveSession = { id: target.id, stop: () => undefined };
  session = active;
  dispatch({ type: 'start' }, { bpm: null, readingDeviceId: null });
  ticker = setInterval(() => {
    dispatch({ type: 'tick', now: Date.now(), inWorkout: holders.has('workout') });
  }, TICK_MS);
  windowTimer = setInterval(flushWindow, READING_WINDOW_MS);
  void checkBlePermissions().then((granted) => {
    if (session !== active) return;
    if (!granted) {
      dispatch({ type: 'unauthorized' });
      return;
    }
    active.stop = startHeartRateSession(target, {
      onReading: (reading, at) => { onReading(active.id, reading, at); },
      onStatus: (status) => { if (session === active) dispatch(statusEvent(status, Date.now())); },
      onDeviceIdChanged: (id, name) => {
        if (session !== active) return;
        active.id = id;
        const moved = { id, name: name ?? target.name };
        if (previewTarget?.id === target.id) previewTarget = moved;
        if (snapshot.strap?.id !== target.id) return;
        commit({ strap: moved });
        onDeviceIdChanged?.(moved);
      },
    });
  });
}

function clearPromoteTimer(): void {
  if (promoteTimer !== null) clearTimeout(promoteTimer);
  promoteTimer = null;
}

function sync(): void {
  const target = desiredTarget(holders, previewTarget, snapshot.strap);
  if (blockedByGiveUp(target, gaveUpId, session !== null)) return;
  if (target?.id === session?.id) return;
  if (session !== null) {
    closeSession();
    dispatch({ type: 'stop' }, { bpm: null });
  }
  if (target !== null) openSession(target);
}

export const strapStore = {
  getSnapshot: (): StrapSnapshot => snapshot,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return (): void => { listeners.delete(listener); };
  },
  subscribeReadings: (listener: ReadingListener): () => void => {
    readingListeners.add(listener);
    return (): void => { readingListeners.delete(listener); };
  },
  setDeviceIdListener: (listener: DeviceIdListener | null): void => {
    onDeviceIdChanged = listener;
  },
  setStrap: (strap: SavedStrap | null, extra: Partial<StrapSnapshot> = {}): void => {
    commit({ ...extra, strap, loaded: true });
    sync();
  },
  setError: (error: string | null): void => {
    commit({ error });
  },
  acquire: (holder: StrapHolder): void => {
    if (holder === 'devices') clearPromoteTimer();
    gaveUpId = gaveUpAfterAcquire(gaveUpId, holder, holders);
    holders.add(holder);
    sync();
  },
  release: (holder: StrapHolder): void => {
    holders.delete(holder);
    if (holder === 'preview') previewTarget = null;
    sync();
  },
  connect: (): void => {
    gaveUpId = null;
    sync();
  },
  preview: (device: SavedStrap): void => {
    previewTarget = device;
    holders.add('preview');
    if (session?.id !== device.id) gaveUpId = null;
    sync();
  },
  promotePreview: (strap: SavedStrap): void => {
    if (previewTarget?.id === strap.id && !holders.has('devices')) {
      holders.add('devices');
      clearPromoteTimer();
      promoteTimer = setTimeout(() => {
        promoteTimer = null;
        strapStore.release('devices');
      }, PROMOTE_GRACE_MS);
    }
    previewTarget = null;
    holders.delete('preview');
    traceStrap('strap.saved', { name: strap.name, id_hash: hashDeviceId(strap.id) });
    strapStore.setStrap(strap);
  },
  reset: (): void => {
    holders.clear();
    clearPromoteTimer();
    previewTarget = null;
    gaveUpId = null;
    closeSession();
    snapshot = initialSnapshot;
    commit({});
  },
};
