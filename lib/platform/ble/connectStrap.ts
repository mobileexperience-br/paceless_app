import { Platform } from 'react-native';
import type { BleManager } from 'react-native-ble-plx';

export const CONNECT_CAP_MS = 15000;

export type ConnectVia = 'retrieve' | 'direct';

export class ConnectCapError extends Error {
  constructor() {
    super('connect_cap');
  }
}

async function isKnown(manager: BleManager, id: string): Promise<boolean> {
  try {
    const known = await manager.devices([id]);
    return known.some((device) => device.id === id);
  } catch {
    return false;
  }
}

export async function connectWithCap(manager: BleManager, id: string, reconnect: boolean): Promise<ConnectVia> {
  const via: ConnectVia = (await isKnown(manager, id)) ? 'retrieve' : 'direct';
  const autoConnect = reconnect && Platform.OS === 'android';
  const capTimer: { id: ReturnType<typeof setTimeout> | null } = { id: null };
  const cap = new Promise<never>((_, reject) => {
    capTimer.id = setTimeout(() => {
      void manager.cancelDeviceConnection(id).catch(() => undefined);
      reject(new ConnectCapError());
    }, CONNECT_CAP_MS);
  });
  try {
    await Promise.race([
      manager.connectToDevice(id, { autoConnect }).then(() => manager.discoverAllServicesAndCharacteristicsForDevice(id)),
      cap,
    ]);
    return via;
  } finally {
    if (capTimer.id !== null) clearTimeout(capTimer.id);
  }
}

export function errorCodeOf(error: unknown): string {
  if (error instanceof ConnectCapError) return 'connect_cap';
  if (error === null) return 'none';
  if (typeof error === 'object' && 'errorCode' in error) {
    const code: unknown = error.errorCode;
    if (typeof code === 'number' || typeof code === 'string') return String(code);
  }
  return 'unknown';
}
