import { useCallback } from 'react';
import { fetchEventDetail, fetchEventPeople } from '@/lib/corraQueries';
import { useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';
import type { EventDetail, PersonSummary } from '@/types/corra';

export interface EventState {
  event: EventDetail | null;
  people: PersonSummary[];
}

const empty: EventState = { event: null, people: [] };

export function useCorraEvent(eventId: string | null): CorraLoad<EventState> {
  const load = useCallback(async (): Promise<EventState> => {
    if (!eventId) return empty;
    const event = await fetchEventDetail(eventId);
    const people = event?.joined ? await fetchEventPeople(eventId) : [];
    return { event, people };
  }, [eventId]);
  return useCorraLoad(eventId ? load : null, empty);
}
