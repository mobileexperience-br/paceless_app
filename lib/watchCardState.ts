import {
  AWAITING_FIRST_HINT,
  AWAITING_FIRST_LABEL,
  CONFIRMING_LABEL,
  CONNECTING_LABEL,
  importedCountLabel,
  LOADING_LABEL,
  NOT_CONFIGURED_LABEL,
  RECONNECT_LABEL,
  relativeSyncLabel,
} from '@/lib/watchCopy';
import type { WatchConnection } from '@/types/watch';

export type WatchCardAction = 'connect' | 'reconnect';

export interface WatchCardState {
  subtitle: string;
  hint: string | null;
  primary: WatchCardAction | null;
  primaryLabel: string;
  primaryDisabled: boolean;
  busy: boolean;
  canDisconnect: boolean;
  connected: boolean;
  danger: boolean;
}

export interface WatchCardInput {
  description: string;
  connection: WatchConnection | null;
  busy: boolean;
  notConfigured: boolean;
  loading: boolean;
  confirming: boolean;
  loadError: boolean;
  count: number | null;
  now: Date;
}

const base: WatchCardState = {
  subtitle: '',
  hint: null,
  primary: null,
  primaryLabel: '',
  primaryDisabled: false,
  busy: false,
  canDisconnect: false,
  connected: false,
  danger: false,
};

function connectedSubtitle(connection: WatchConnection, count: number | null, now: Date): string | null {
  if (connection.lastSyncAt === null) return null;
  const sync = `Conectado. Última sincronização ${relativeSyncLabel(connection.lastSyncAt, now)}`;
  return count !== null && count > 0 ? `${sync} · ${importedCountLabel(count)}` : sync;
}

export function garminCardState(input: WatchCardInput): WatchCardState {
  const { connection, busy, notConfigured, loading, confirming, loadError, count, now } = input;
  if (loading || confirming) {
    return { ...base, subtitle: confirming ? CONFIRMING_LABEL : LOADING_LABEL, primary: 'connect', primaryLabel: 'Conectar', primaryDisabled: true };
  }
  if (loadError && connection === null) {
    return { ...base, subtitle: input.description, primary: 'connect', primaryLabel: 'Conectar', primaryDisabled: true };
  }
  if (connection?.status === 'reconnect_required') {
    return {
      ...base,
      subtitle: RECONNECT_LABEL,
      primary: 'reconnect',
      primaryLabel: busy ? 'Abrindo...' : 'Reconectar',
      primaryDisabled: busy,
      busy,
      canDisconnect: true,
      danger: true,
    };
  }
  if (connection) {
    const synced = connectedSubtitle(connection, count, now);
    if (synced !== null) return { ...base, subtitle: synced, canDisconnect: true, connected: true, busy };
    if (count !== null && count > 0) {
      return { ...base, subtitle: `Conectado. ${importedCountLabel(count)}`, canDisconnect: true, connected: true, busy };
    }
    return { ...base, subtitle: AWAITING_FIRST_LABEL, hint: AWAITING_FIRST_HINT, canDisconnect: true, connected: true, busy };
  }
  if (notConfigured) {
    return { ...base, subtitle: NOT_CONFIGURED_LABEL, primary: 'connect', primaryLabel: 'Conectar', primaryDisabled: true };
  }
  if (busy) {
    return { ...base, subtitle: CONNECTING_LABEL, primary: 'connect', primaryLabel: 'Abrindo...', primaryDisabled: true, busy: true };
  }
  return { ...base, subtitle: input.description, primary: 'connect', primaryLabel: 'Conectar' };
}
