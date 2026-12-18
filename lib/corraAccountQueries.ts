import { corraClient, run } from '@/lib/corraDb';
import { isRecord } from '@/lib/activities';
import { parseList, parseStanding, parseTrip } from '@/lib/corraParsers';
import type { Standing, Trip } from '@/types/corra';

export async function fetchTrips(): Promise<Trip[]> {
  const data = await run(corraClient().from('corra_trips').select('id, city_id, starts_on, ends_on, ibge_cities(id, name, uf)').order('starts_on'));
  return parseList(data, parseTrip);
}

export async function createTrip(cityId: number, startsOn: string, endsOn: string): Promise<void> {
  await run(corraClient().from('corra_trips').insert({ city_id: cityId, starts_on: startsOn, ends_on: endsOn }));
}

export async function deleteTrip(tripId: string): Promise<void> {
  await run(corraClient().from('corra_trips').delete().eq('id', tripId));
}

export async function isWatchingCity(cityId: number): Promise<boolean> {
  const data = await run(corraClient().from('corra_city_watch').select('city_id').eq('city_id', cityId).limit(1));
  return Array.isArray(data) && data.length > 0;
}

export async function watchCity(cityId: number): Promise<void> {
  await run(corraClient().from('corra_city_watch').upsert({ city_id: cityId }, { onConflict: 'user_id,city_id', ignoreDuplicates: true }));
}

export async function fetchStanding(): Promise<Standing | null> {
  const data = await run(corraClient().rpc('corra_my_standing'));
  return Array.isArray(data) ? parseStanding(data[0]) : null;
}

export async function appealReport(reportId: string): Promise<void> {
  await run(corraClient().rpc('corra_appeal', { p_report: reportId }));
}

export async function deleteMyCorraData(): Promise<void> {
  await run(corraClient().rpc('corra_delete_my_data'));
}

export interface CorraPushPrefs {
  corra_event_updates: boolean;
  corra_messages: boolean;
  corra_reminders: boolean;
}

export const defaultPushPrefs: CorraPushPrefs = { corra_event_updates: true, corra_messages: true, corra_reminders: true };

export async function fetchPushPrefs(userId: string): Promise<CorraPushPrefs> {
  const data = await run(
    corraClient()
      .from('notification_settings')
      .select('corra_event_updates, corra_messages, corra_reminders')
      .eq('user_id', userId)
      .maybeSingle(),
  );
  if (!isRecord(data)) return defaultPushPrefs;
  return {
    corra_event_updates: data['corra_event_updates'] !== false,
    corra_messages: data['corra_messages'] !== false,
    corra_reminders: data['corra_reminders'] !== false,
  };
}

export async function savePushPrefs(userId: string, prefs: CorraPushPrefs): Promise<void> {
  await run(corraClient().from('notification_settings').upsert({ user_id: userId, ...prefs }, { onConflict: 'user_id' }));
}
