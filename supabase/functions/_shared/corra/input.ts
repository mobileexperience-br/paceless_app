export const corraActions = [
  'create_event',
  'join_event',
  'post_message',
  'send_invite',
  'respond_invite',
  'report',
  'verify_phone',
  'dispatch_reminders',
] as const;

export type CorraAction = (typeof corraActions)[number];

export const corraPhases = ['walk_run', 'run_5k', 'run_10k', 'maintain'] as const;
export type CorraPhase = (typeof corraPhases)[number];

export type Fields = ReadonlyMap<string, unknown>;

export function fieldsOf(raw: unknown): Fields {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return new Map<string, unknown>();
  return new Map<string, unknown>(Object.entries(raw));
}

export function actionOf(fields: Fields): CorraAction | null {
  const value = fields.get('action');
  return corraActions.find((action) => action === value) ?? null;
}

export function textField(fields: Fields, key: string, min: number, max: number): string | null {
  const value = fields.get(key);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

export function optionalText(fields: Fields, key: string, max: number): string | null | undefined {
  const value = fields.get(key);
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : undefined;
}

export function uuidField(fields: Fields, key: string): string | null {
  const value = fields.get(key);
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value
    : null;
}

export function dateField(fields: Fields, key: string): Date | null {
  const value = fields.get(key);
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function intField(fields: Fields, key: string, min: number, max: number): number | null {
  const value = fields.get(key);
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

export function phaseField(fields: Fields, key: string): CorraPhase | null {
  const value = fields.get(key);
  return corraPhases.find((phase) => phase === value) ?? null;
}

export function boolField(fields: Fields, key: string): boolean {
  return fields.get(key) === true;
}

export interface EventInput {
  title: string;
  neighborhood: string;
  meetingPoint: string;
  startsAt: Date;
  durationMin: number;
  phase: CorraPhase;
  capacity: number;
  accessibleRoute: boolean;
  referenceWorkout: Record<string, unknown> | null;
}

function referenceOf(fields: Fields): Record<string, unknown> | null {
  const value = fields.get('referenceWorkout');
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const entries = Object.entries(value).filter(([, item]) => ['string', 'number'].includes(typeof item));
  return entries.length > 0 ? Object.fromEntries(entries.slice(0, 8)) : null;
}

export function parseEventInput(fields: Fields): EventInput | null {
  const title = textField(fields, 'title', 3, 60);
  const neighborhood = textField(fields, 'neighborhood', 2, 60);
  const meetingPoint = textField(fields, 'meetingPoint', 3, 140);
  const startsAt = dateField(fields, 'startsAt');
  const durationMin = intField(fields, 'durationMin', 15, 180);
  const phase = phaseField(fields, 'phase');
  const capacity = intField(fields, 'capacity', 3, 20);
  if (!title || !neighborhood || !meetingPoint || !startsAt || durationMin === null || !phase || capacity === null) {
    return null;
  }
  return {
    title,
    neighborhood,
    meetingPoint,
    startsAt,
    durationMin,
    phase,
    capacity,
    accessibleRoute: boolField(fields, 'accessibleRoute'),
    referenceWorkout: referenceOf(fields),
  };
}
