import { corraClient, run } from '@/lib/corraDb';
import { isRecord } from '@/lib/activities';
import { parseInvite, parseList, parseMessage, parsePerson, parsePersonProfile } from '@/lib/corraParsers';
import type { CorraMessage, CorraPhase, Invite, PersonProfile, PersonSummary } from '@/types/corra';

const inviteColumns =
  'id, sender_id, recipient_id, starts_at, meeting_point, city_id, note, status, sender_confirmed_at, recipient_confirmed_at';

export async function fetchPeople(cityId: number, phase: CorraPhase | null): Promise<PersonSummary[]> {
  const data = await run(corraClient().rpc('corra_public_profiles', { p_city: cityId, p_phase: phase }));
  return parseList(data, parsePerson);
}

export async function fetchPerson(userId: string): Promise<PersonProfile | null> {
  const data = await run(corraClient().rpc('corra_public_profile', { p_user: userId }));
  return Array.isArray(data) ? parsePersonProfile(data[0]) : null;
}

export type Thread = { eventId: string } | { inviteId: string };

export async function fetchMessages(thread: Thread): Promise<CorraMessage[]> {
  const base = corraClient().from('corra_messages').select('id, author_id, body, created_at');
  const query = 'eventId' in thread ? base.eq('event_id', thread.eventId) : base.eq('invite_id', thread.inviteId);
  const data = await run(query.order('created_at', { ascending: false }).limit(100));
  return parseList(data, parseMessage).reverse();
}

export async function fetchInvites(): Promise<Invite[]> {
  const data = await run(corraClient().from('corra_invites').select(inviteColumns).order('starts_at', { ascending: false }).limit(50));
  return parseList(data, parseInvite);
}

export async function fetchInvite(inviteId: string): Promise<Invite | null> {
  return parseInvite(await run(corraClient().from('corra_invites').select(inviteColumns).eq('id', inviteId).maybeSingle()));
}

export async function confirmInvite(invite: Invite, userId: string): Promise<void> {
  const column = invite.senderId === userId ? 'sender_confirmed_at' : 'recipient_confirmed_at';
  await run(corraClient().from('corra_invites').update({ [column]: new Date().toISOString() }).eq('id', invite.id).select('id'));
}

export interface RatingInput {
  score: number;
  feltSafe: boolean;
}

export async function rate(target: Thread, input: RatingInput): Promise<void> {
  const ids = 'eventId' in target ? { event_id: target.eventId } : { invite_id: target.inviteId };
  await run(corraClient().from('corra_ratings').insert({ ...ids, score: input.score, felt_safe: input.feltSafe }));
}

export async function hasRated(target: Thread): Promise<boolean> {
  const base = corraClient().from('corra_ratings').select('id');
  const query = 'eventId' in target ? base.eq('event_id', target.eventId) : base.eq('invite_id', target.inviteId);
  const data = await run(query.limit(1));
  return Array.isArray(data) && data.length > 0;
}

export interface BlockedPerson {
  userId: string;
  firstName: string;
}

function parseBlocked(row: unknown): BlockedPerson | null {
  if (!isRecord(row) || typeof row['user_id'] !== 'string') return null;
  return { userId: row['user_id'], firstName: typeof row['first_name'] === 'string' ? row['first_name'] : '' };
}

export async function fetchBlocked(): Promise<BlockedPerson[]> {
  return parseList(await run(corraClient().rpc('corra_my_blocks')), parseBlocked);
}

export async function blockUser(userId: string): Promise<void> {
  await run(corraClient().from('corra_blocks').upsert({ blocked_id: userId }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true }));
}

export async function unblockUser(userId: string): Promise<void> {
  await run(corraClient().from('corra_blocks').delete().eq('blocked_id', userId));
}

export interface EligibleActivity {
  id: string;
  startedAt: Date;
  distanceMeters: number | null;
}

function parseActivity(row: unknown): EligibleActivity | null {
  if (!isRecord(row) || typeof row['id'] !== 'string' || typeof row['started_at'] !== 'string') return null;
  const distance = row['distance_meters'];
  return { id: row['id'], startedAt: new Date(row['started_at']), distanceMeters: typeof distance === 'number' || typeof distance === 'string' ? Number(distance) : null };
}

export async function fetchEligibleActivities(startsAt: Date): Promise<EligibleActivity[]> {
  const window = 3 * 3_600_000;
  const data = await run(
    corraClient()
      .from('activities')
      .select('id, started_at, distance_meters')
      .gte('started_at', new Date(startsAt.getTime() - window).toISOString())
      .lte('started_at', new Date(startsAt.getTime() + window).toISOString())
      .order('started_at')
      .limit(10),
  );
  return parseList(data, parseActivity);
}
