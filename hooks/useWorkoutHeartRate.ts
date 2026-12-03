import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { AppState } from 'react-native';
import { useReconnectedNotice } from '@/hooks/useReconnectedNotice';
import { useStrap } from '@/hooks/useStrap';
import { clearActiveSamples, loadActiveSamples, saveActiveSamples } from '@/lib/activeHeartRate';
import { addSample, summarize } from '@/lib/heartRate/heartRateStats.ts';
import { zoneFor } from '@/lib/heartRate/heartRateZones.ts';
import { strapStore } from '@/lib/strap/strapStore';
import type { StrapView } from '@/lib/strap/strapView.ts';
import type { HeartRateSample, HeartRateSummary, HeartRateZone } from '@/types/heartRate';

export type WorkoutStrapStatus = StrapView;

export interface WorkoutHeartRate {
  status: WorkoutStrapStatus;
  bpm: number | null;
  dimmed: boolean;
  reconnected: boolean;
  zone: HeartRateZone | null;
  peek: () => HeartRateSummary | null;
  finish: () => HeartRateSummary | null;
  discard: () => void;
}

interface WorkoutHeartRateOptions {
  running: boolean;
  startedAtRef: RefObject<Date>;
  maxHeartRate: number | null;
  sessionKey: string;
}

const MS_PER_SECOND = 1000;
const PERSIST_INTERVAL_MS = 30000;

export function useWorkoutHeartRate({
  running,
  startedAtRef,
  maxHeartRate,
  sessionKey,
}: WorkoutHeartRateOptions): WorkoutHeartRate {
  const { view } = useStrap();
  const reconnected = useReconnectedNotice(view.view);
  const samplesRef = useRef<HeartRateSample[]>([]);
  const runningRef = useRef<boolean>(running);
  const closedRef = useRef<boolean>(false);

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    const persist = (): void => {
      if (samplesRef.current.length === 0) return;
      void saveActiveSamples(sessionKey, samplesRef.current);
    };
    const timer = setInterval(persist, PERSIST_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') persist();
    });
    return (): void => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [sessionKey]);

  useEffect(() => {
    let active = true;
    closedRef.current = false;
    void loadActiveSamples(sessionKey).then((restored) => {
      if (active && samplesRef.current.length === 0) samplesRef.current = restored;
    });
    const unsubscribe = strapStore.subscribeReadings((reading, receivedAtMs) => {
      if (closedRef.current || !runningRef.current) return;
      const elapsedMs = receivedAtMs - startedAtRef.current.getTime();
      const tOffsetS = Math.max(0, Math.floor(elapsedMs / MS_PER_SECOND));
      samplesRef.current = addSample(samplesRef.current, { tOffsetS, bpm: reading.bpm });
    });
    strapStore.acquire('workout');
    return (): void => {
      active = false;
      closedRef.current = true;
      unsubscribe();
      strapStore.release('workout');
    };
  }, [sessionKey, startedAtRef]);

  const close = useCallback((): HeartRateSample[] => {
    closedRef.current = true;
    strapStore.release('workout');
    const samples = samplesRef.current;
    samplesRef.current = [];
    void clearActiveSamples();
    return samples;
  }, []);

  const peek = useCallback((): HeartRateSummary | null => summarize(samplesRef.current, maxHeartRate), [maxHeartRate]);

  const finish = useCallback((): HeartRateSummary | null => summarize(close(), maxHeartRate), [close, maxHeartRate]);

  const discard = useCallback((): void => {
    close();
  }, [close]);

  const bpm = view.bpm;
  const zone = bpm !== null && maxHeartRate !== null ? zoneFor(bpm, maxHeartRate) : null;

  return { status: view.view, bpm, dimmed: view.dimmed, reconnected, zone, peek, finish, discard };
}
