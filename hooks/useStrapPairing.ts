import { useCallback, useRef, useState } from 'react';
import {
  prepareBluetooth,
  scanHeartRateDevices,
  type BluetoothPreparation,
  type ScannedStrap,
} from '@/lib/platform/heartRateBle';
import { strapStore } from '@/lib/strap/strapStore';
import { traceStrap } from '@/lib/strap/strapTrace.ts';

const SCAN_WINDOW_MS = 20000;

export type PairingPhase =
  | 'intro'
  | 'scanning'
  | 'notFound'
  | 'failed'
  | BluetoothPreparation;

export interface StrapPairing {
  phase: PairingPhase;
  devices: ScannedStrap[];
  selectedId: string | null;
  scanEnded: boolean;
  start: () => Promise<void>;
  rescan: () => void;
  select: (device: ScannedStrap) => void;
  stop: () => void;
}

export function useStrapPairing(): StrapPairing {
  const [phase, setPhase] = useState<PairingPhase>('intro');
  const [devices, setDevices] = useState<ScannedStrap[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scanEnded, setScanEnded] = useState<boolean>(false);
  const devicesRef = useRef<ScannedStrap[]>([]);
  const selectedRef = useRef<string | null>(null);
  const stopScanRef = useRef<(() => void) | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanStartedRef = useRef<number>(0);

  const stopScan = useCallback((): void => {
    if (scanTimerRef.current !== null) clearTimeout(scanTimerRef.current);
    scanTimerRef.current = null;
    if (stopScanRef.current === null) return;
    stopScanRef.current();
    stopScanRef.current = null;
    traceStrap('ble.scan.end', { found: devicesRef.current.length, duration_ms: Date.now() - scanStartedRef.current });
  }, []);

  const stop = useCallback((): void => {
    stopScan();
    selectedRef.current = null;
    strapStore.release('preview');
  }, [stopScan]);

  const launchScan = useCallback((): void => {
    stopScan();
    setScanEnded(false);
    setPhase('scanning');
    scanStartedRef.current = Date.now();
    traceStrap('ble.scan.start', { filter: '180d' });
    stopScanRef.current = scanHeartRateDevices(
      (device) => {
        if (devicesRef.current.some((known) => known.id === device.id)) return;
        devicesRef.current = [...devicesRef.current, device];
        setDevices(devicesRef.current);
      },
      (failure) => {
        stop();
        setPhase(failure);
      },
    );
    scanTimerRef.current = setTimeout(() => {
      scanTimerRef.current = null;
      stopScan();
      if (devicesRef.current.length === 0) setPhase('notFound');
      else setScanEnded(true);
    }, SCAN_WINDOW_MS);
  }, [stop, stopScan]);

  const start = useCallback(async (): Promise<void> => {
    const result = await prepareBluetooth();
    if (result !== 'ready') {
      setPhase(result);
      return;
    }
    stop();
    devicesRef.current = [];
    setDevices([]);
    setSelectedId(null);
    launchScan();
  }, [launchScan, stop]);

  const rescan = useCallback((): void => {
    launchScan();
  }, [launchScan]);

  const select = useCallback(
    (device: ScannedStrap): void => {
      stopScan();
      setScanEnded(true);
      if (selectedRef.current === device.id) {
        strapStore.connect();
        return;
      }
      selectedRef.current = device.id;
      setSelectedId(device.id);
      strapStore.preview(device);
    },
    [stopScan],
  );

  return { phase, devices, selectedId, scanEnded, start, rescan, select, stop };
}
