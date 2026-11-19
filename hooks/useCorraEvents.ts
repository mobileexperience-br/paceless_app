import { useCallback } from 'react';
import { fetchEvents, type EventFilters } from '@/lib/corraQueries';
import { isWatchingCity, watchCity } from '@/lib/corraAccountQueries';
import { periodOf } from '@/lib/corraFormat';
import { useCorraLoad, type CorraLoad } from '@/hooks/useCorraLoad';
import type { DayPeriod, EventSummary } from '@/types/corra';

export interface EventsState {
  events: EventSummary[];
  watching: boolean;
}

const empty: EventsState = { events: [], watching: false };

export interface UseCorraEvents extends CorraLoad<EventsState> {
  watch: () => Promise<void>;
}

export function useCorraEvents(cityId: number | null, filters: EventFilters, period: DayPeriod | null): UseCorraEvents {
  const { phase, date, accessibleOnly } = filters;
  const load = useCallback(async (): Promise<EventsState> => {
    if (cityId === null) return empty;
    const [events, watching] = await Promise.all([
      fetchEvents(cityId, { phase, date, accessibleOnly }),
      isWatchingCity(cityId),
    ]);
    return { events: period ? events.filter((event) => periodOf(event.startsAt) === period) : events, watching };
  }, [cityId, phase, date, accessibleOnly, period]);
  const state = useCorraLoad(cityId === null ? null : load, empty);
  const { reload } = state;
  const watch = useCallback(async (): Promise<void> => {
    if (cityId === null) return;
    await watchCity(cityId);
    await reload();
  }, [cityId, reload]);
  return { ...state, watch };
}
