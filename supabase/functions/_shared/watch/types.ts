export type WatchProviderId = 'garmin' | 'polar' | 'coros';

export interface TokenSet {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string | null;
  externalUserId: string | null;
}

export interface Connection {
  id: string;
  userId: string;
  provider: WatchProviderId;
  externalUserId: string;
  accessToken: string;
  refreshToken: string | null;
  accessExpiresAt: string | null;
  status: 'active' | 'reconnect_required';
}

export interface NormalizedActivity {
  externalId: string;
  type: 'run' | 'walk';
  startedAt: Date;
  durationSeconds: number;
  distanceMeters: number;
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  sourceName: string | null;
  metrics?: ActivityMetrics;
}

export interface ActivityMetrics {
  caloriesKcal: number | null;
  steps: number | null;
  avgCadenceSpm: number | null;
  maxCadenceSpm: number | null;
  maxSpeedMps: number | null;
  elevationGainM: number | null;
  elevationLossM: number | null;
}

export interface DetailLap {
  index: number;
  start_offset_s: number;
}

export interface DetailRoutePoint {
  latitude: number;
  longitude: number;
  timestamp: number;
}

export interface DetailSplit {
  index: number;
  meters: number;
  seconds: number;
}

export interface DetailSample {
  t_offset_s: number;
  hr_bpm: number | null;
  speed_mps: number | null;
  elevation_m: number | null;
  distance_m: number | null;
  cadence_spm: number | null;
  power_w: number | null;
  temperature_c: number | null;
}

export interface ActivityDetails {
  externalId: string;
  activity: NormalizedActivity | null;
  route: DetailRoutePoint[];
  splits: DetailSplit[];
  samples: DetailSample[];
  laps: DetailLap[];
}

export interface WebhookEvent {
  externalUserId: string;
  activity: NormalizedActivity | null;
  activityUrl: string | null;
  details: ActivityDetails | null;
  detailsUrl: string | null;
  deregistered: boolean;
}

export type WebhookResult =
  | { ok: false; status: number }
  | { ok: true; events: WebhookEvent[]; reply: Response | null };

export interface PlannedStep {
  kind: 'warmup' | 'cooldown' | 'run' | 'walk';
  durationSec: number;
}

export interface PlannedWorkoutBlock {
  times: number;
  steps: PlannedStep[];
}

export interface PlannedWorkout {
  id: string;
  title: string;
  scheduledDate: string;
  zone: number | null;
  targetDurationMinutes: number | null;
  targetDistanceMeters: number | null;
  blocks: PlannedWorkoutBlock[];
}

export interface ExportResult {
  externalWorkoutId: string;
  externalScheduleId: string | null;
}

export type SendWorkout = (
  connection: Connection,
  workout: PlannedWorkout,
  previousWorkoutId: string | null,
) => Promise<ExportResult>;

export interface WatchProvider {
  id: WatchProviderId;
  isConfigured(): boolean;
  authorizeUrl(state: string, codeChallenge: string | null): string;
  usesPkce: boolean;
  exchangeCode(code: string, verifier: string | null): Promise<TokenSet>;
  refresh(connection: Connection): Promise<TokenSet | null>;
  fetchUserId(tokens: TokenSet): Promise<string>;
  parseWebhook(req: Request, body: string): Promise<WebhookResult>;
  fetchActivity(connection: Connection, url: string): Promise<NormalizedActivity[]>;
  fetchDetails?(connection: Connection, url: string): Promise<ActivityDetails[]>;
  revoke(connection: Connection): Promise<void>;
  sendWorkout: SendWorkout | null;
}

export type ProviderErrorCode = 'reconnect_required' | 'permission_missing' | 'polar_consent' | 'upstream';

export class ProviderError extends Error {
  code: ProviderErrorCode;

  constructor(code: ProviderErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}
