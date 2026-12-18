import { corraClient, run } from '@/lib/corraDb';
import { normalizeCitySearch } from '@/lib/corraCity';
import { parseCity, parseCorraProfile, parseEventDetail, parseEventSummary, parseList, parsePerson } from '@/lib/corraParsers';
import type { City, CorraPhase, CorraProfile, EventDetail, EventSummary, PersonSummary } from '@/types/corra';

const profileColumns = 'city_id, phase, plan_week, show_photo, status, verified_phone';
const eventColumns =
  'id, creator_id, city_id, title, neighborhood, starts_at, duration_min, phase, accessible_route, capacity, is_official, is_featured, creator_first_name, participant_count, joined';

export async function fetchCorraProfile(userId: string): Promise<CorraProfile | null> {
  const data = await run(corraClient().from('corra_profiles').select(profileColumns).eq('user_id', userId).maybeSingle());
  return parseCorraProfile(data);
}

export interface ActivateInput {
  cityId: number;
  phase: CorraPhase;
  planWeek: number | null;
  showPhoto: boolean;
}

export async function activateCorra(input: ActivateInput): Promise<void> {
  await run(
    corraClient().rpc('corra_activate', {
      p_city: input.cityId,
      p_phase: input.phase,
      p_plan_week: input.planWeek,
      p_show_photo: input.showPhoto,
    }),
  );
}

export type ProfileChanges = Partial<{ phase: CorraPhase; plan_week: number | null; show_photo: boolean; status: 'active' | 'paused' }>;

export async function updateCorraProfile(userId: string, changes: ProfileChanges): Promise<void> {
  await run(corraClient().from('corra_profiles').update(changes).eq('user_id', userId).select('user_id'));
}

export async function setCorraCity(cityId: number): Promise<void> {
  await run(corraClient().rpc('corra_set_city', { p_city: cityId }));
}

export async function searchCities(term: string): Promise<City[]> {
  const normalized = normalizeCitySearch(term);
  const data = await run(
    corraClient().from('ibge_cities').select('id, name, uf').ilike('search_name', `%${normalized}%`).order('name').limit(20),
  );
  return parseList(data, parseCity);
}

export async function fetchCity(cityId: number): Promise<City | null> {
  return parseCity(await run(corraClient().from('ibge_cities').select('id, name, uf').eq('id', cityId).maybeSingle()));
}

export interface EventFilters {
  phase: CorraPhase | null;
  date: string | null;
  accessibleOnly: boolean;
}

export async function fetchEvents(cityId: number, filters: EventFilters): Promise<EventSummary[]> {
  let query = corraClient()
    .rpc('corra_city_events', { p_city: cityId, p_accessible_only: filters.accessibleOnly })
    .select(eventColumns)
    .gt('starts_at', new Date().toISOString());
  if (filters.phase) query = query.eq('phase', filters.phase);
  if (filters.date) {
    const start = new Date(`${filters.date}T00:00:00-03:00`);
    query = query.gte('starts_at', start.toISOString()).lt('starts_at', new Date(start.getTime() + 86_400_000).toISOString());
  }
  const data = await run(query.order('is_featured', { ascending: false }).order('starts_at').limit(50));
  return parseList(data, parseEventSummary);
}

export async function fetchEventsBetween(cityId: number, from: string, to: string): Promise<EventSummary[]> {
  const data = await run(
    corraClient()
      .rpc('corra_city_events', { p_city: cityId })
      .select(eventColumns)
      .gte('starts_at', new Date(`${from}T00:00:00-03:00`).toISOString())
      .lt('starts_at', new Date(new Date(`${to}T00:00:00-03:00`).getTime() + 86_400_000).toISOString())
      .order('starts_at')
      .limit(50),
  );
  return parseList(data, parseEventSummary);
}

export async function fetchEventDetail(eventId: string): Promise<EventDetail | null> {
  const data = await run(corraClient().rpc('corra_event_detail', { p_event: eventId }));
  return Array.isArray(data) ? parseEventDetail(data[0]) : null;
}

export async function fetchEventPeople(eventId: string): Promise<PersonSummary[]> {
  return parseList(await run(corraClient().rpc('corra_event_people', { p_event: eventId })), parsePerson);
}

export async function leaveEvent(eventId: string, userId: string): Promise<void> {
  await run(corraClient().from('corra_event_participants').delete().eq('event_id', eventId).eq('user_id', userId));
}

export async function cancelEvent(eventId: string): Promise<void> {
  await run(corraClient().from('corra_events').update({ status: 'cancelled' }).eq('id', eventId).select('id'));
}

export async function setBoardMuted(eventId: string, userId: string, muted: boolean): Promise<void> {
  await run(corraClient().from('corra_event_participants').update({ muted }).eq('event_id', eventId).eq('user_id', userId).select('event_id'));
}

export async function checkIn(eventId: string, userId: string, activityId: string | null): Promise<void> {
  await run(
    corraClient()
      .from('corra_event_participants')
      .update({ attended: true, activity_id: activityId })
      .eq('event_id', eventId)
      .eq('user_id', userId)
      .select('event_id'),
  );
}
