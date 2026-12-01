export type WatchProvider = 'garmin' | 'polar' | 'coros';

export type WatchConnectionStatus = 'active' | 'reconnect_required';

export interface WatchConnection {
  provider: WatchProvider;
  status: WatchConnectionStatus;
  lastSyncAt: Date | null;
  connectedAt: Date;
}

export type WatchFailure =
  | 'not_configured'
  | 'permission_missing'
  | 'reconnect_required'
  | 'not_connected'
  | 'not_supported'
  | 'offline'
  | 'unknown';

export type WatchResult = { ok: true } | { ok: false; failure: WatchFailure };

export type WatchReturnReason = 'denied' | 'expired_state' | 'polar_consent' | 'not_configured' | 'unknown';

export interface WatchReturn {
  provider: WatchProvider;
  ok: boolean;
  reason: WatchReturnReason | null;
}

export type WatchConnectResult = { ok: true; returned: WatchReturn | null } | { ok: false; failure: WatchFailure };
