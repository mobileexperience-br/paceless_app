import { isRecord } from '@/lib/activities';
import { isCorraPhase } from '@/lib/corraPhase';
import type {
  City,
  CorraMessage,
  CorraProfile,
  CorraStatus,
  EventDetail,
  EventSummary,
  Invite,
  InviteStatus,
  PersonProfile,
  PersonSummary,
  Standing,
  Trip,
} from '@/types/corra';

const statuses: readonly CorraStatus[] = ['active', 'paused', 'suspended', 'banned'];
const inviteStatuses: readonly InviteStatus[] = ['pending', 'accepted', 'declined', 'cancelled', 'expired', 'done'];

function str(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function date(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function oneOf<T extends string>(options: readonly T[], value: unknown): T | null {
  return options.find((option) => option === value) ?? null;
}

export function parseList<T>(rows: unknown, parse: (row: unknown) => T | null): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row: unknown): T[] => {
    const parsed = parse(row);
    return parsed === null ? [] : [parsed];
  });
}

export function parseCity(row: unknown): City | null {
  if (!isRecord(row)) return null;
  const id = num(row['id']);
  const name = str(row['name']);
  const uf = str(row['uf']);
  return id === null || !name || !uf ? null : { id, name, uf: uf.trim() };
}

export function parseCorraProfile(row: unknown): CorraProfile | null {
  if (!isRecord(row)) return null;
  const cityId = num(row['city_id']);
  const phase = row['phase'];
  const status = oneOf(statuses, row['status']);
  if (cityId === null || !isCorraPhase(phase) || !status) return null;
  return {
    cityId,
    phase,
    planWeek: num(row['plan_week']),
    showPhoto: row['show_photo'] !== false,
    status,
    verifiedPhone: row['verified_phone'] === true,
  };
}

export function parseEventSummary(row: unknown): EventSummary | null {
  if (!isRecord(row)) return null;
  const id = str(row['id']);
  const creatorId = str(row['creator_id']);
  const cityId = num(row['city_id']);
  const title = str(row['title']);
  const neighborhood = str(row['neighborhood']);
  const startsAt = date(row['starts_at']);
  const durationMin = num(row['duration_min']);
  const capacity = num(row['capacity']);
  const phase = row['phase'];
  if (!id || !creatorId || cityId === null || !title || !neighborhood || !startsAt) return null;
  if (durationMin === null || capacity === null || !isCorraPhase(phase)) return null;
  return {
    id,
    creatorId,
    cityId,
    title,
    neighborhood,
    startsAt,
    durationMin,
    phase,
    accessibleRoute: row['accessible_route'] === true,
    capacity,
    isOfficial: row['is_official'] === true,
    isFeatured: row['is_featured'] === true,
    creatorFirstName: str(row['creator_first_name']) ?? '',
    participantCount: num(row['participant_count']) ?? 0,
    joined: row['joined'] === true,
  };
}

export function parseEventDetail(row: unknown): EventDetail | null {
  const summary = parseEventSummary(row);
  if (!summary || !isRecord(row)) return null;
  return {
    ...summary,
    meetingPoint: str(row['meeting_point']),
    status: str(row['status']) ?? 'scheduled',
    creatorEventsDone: num(row['creator_events_done']) ?? 0,
    creatorAttendanceRate: num(row['creator_attendance_rate']),
    muted: row['muted'] === true,
    attended: typeof row['attended'] === 'boolean' ? row['attended'] : null,
    activityId: str(row['activity_id']),
  };
}

export function parsePerson(row: unknown): PersonSummary | null {
  if (!isRecord(row)) return null;
  const userId = str(row['user_id']);
  const phase = row['phase'];
  if (!userId || !isCorraPhase(phase)) return null;
  return {
    userId,
    firstName: str(row['first_name']) ?? '',
    avatarPath: str(row['avatar_path']),
    phase,
    planWeek: num(row['plan_week']),
    eventsAttended: num(row['events_attended']) ?? 0,
  };
}

export function parsePersonProfile(row: unknown): PersonProfile | null {
  const person = parsePerson(row);
  if (!person || !isRecord(row)) return null;
  const badges = Array.isArray(row['badges']) ? row['badges'].filter((item): item is string => typeof item === 'string') : [];
  return { ...person, cityName: str(row['city_name']) ?? '', badges };
}

export function parseMessage(row: unknown): CorraMessage | null {
  if (!isRecord(row)) return null;
  const id = str(row['id']);
  const authorId = str(row['author_id']);
  const body = str(row['body']);
  const createdAt = date(row['created_at']);
  return !id || !authorId || body === null || !createdAt ? null : { id, authorId, body, createdAt };
}

export function parseInvite(row: unknown): Invite | null {
  if (!isRecord(row)) return null;
  const id = str(row['id']);
  const senderId = str(row['sender_id']);
  const recipientId = str(row['recipient_id']);
  const startsAt = date(row['starts_at']);
  const meetingPoint = str(row['meeting_point']);
  const cityId = num(row['city_id']);
  const status = oneOf(inviteStatuses, row['status']);
  if (!id || !senderId || !recipientId || !startsAt || !meetingPoint || cityId === null || !status) return null;
  return {
    id,
    senderId,
    recipientId,
    startsAt,
    meetingPoint,
    cityId,
    note: str(row['note']),
    status,
    senderConfirmedAt: date(row['sender_confirmed_at']),
    recipientConfirmedAt: date(row['recipient_confirmed_at']),
  };
}

export function parseTrip(row: unknown): Trip | null {
  if (!isRecord(row)) return null;
  const id = str(row['id']);
  const cityId = num(row['city_id']);
  const startsOn = str(row['starts_on']);
  const endsOn = str(row['ends_on']);
  const city = parseCity(row['ibge_cities']);
  if (!id || cityId === null || !startsOn || !endsOn) return null;
  return { id, cityId, cityName: city ? `${city.name} - ${city.uf}` : '', startsOn, endsOn };
}

export function parseStanding(row: unknown): Standing | null {
  if (!isRecord(row)) return null;
  const status = oneOf(statuses, row['status']);
  return status ? { status, reportId: str(row['report_id']), reportStatus: str(row['report_status']) } : null;
}
