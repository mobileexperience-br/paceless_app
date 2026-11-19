import { useCallback, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, EmptyState, Text } from '@/components';
import { EventCard } from '@/components/corra/EventCard';
import { PersonCard } from '@/components/corra/PersonCard';
import { fetchEventsBetween } from '@/lib/corraQueries';
import { fetchPeople } from '@/lib/corraSocialQueries';
import { useCorraLoad } from '@/hooks/useCorraLoad';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { EventSummary, PersonSummary, Trip } from '@/types/corra';

interface TripData {
  events: EventSummary[];
  people: PersonSummary[];
}

const empty: TripData = { events: [], people: [] };

export function TripResults({ trip }: { trip: Trip }): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const load = useCallback(async (): Promise<TripData> => {
    const [events, people] = await Promise.all([
      fetchEventsBetween(trip.cityId, trip.startsOn, trip.endsOn),
      fetchPeople(trip.cityId, null),
    ]);
    return { events, people };
  }, [trip.cityId, trip.startsOn, trip.endsOn]);
  const { data, loading } = useCorraLoad(load, empty);

  if (loading) return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando destino" />;
  return (
    <View style={styles.section}>
      <Text variant="captionStrong">Eventos no período</Text>
      {data.events.length === 0 ? (
        <EmptyState title="Nenhum evento nessas datas" description="Você pode criar um quando chegar ao destino." />
      ) : (
        data.events.map((event) => (
          <EventCard key={event.id} event={event} onPress={() => { router.push(`/corra/events/${event.id}`); }} />
        ))
      )}
      <Text variant="captionStrong">Pessoas no destino</Text>
      {data.people.length === 0 ? (
        <EmptyState title="Ninguém por lá ainda" />
      ) : (
        <Card flush>
          {data.people.map((person, index) => (
            <PersonCard
              key={person.userId}
              person={person}
              divider={index < data.people.length - 1}
              onPress={() => { router.push(`/corra/people/${person.userId}`); }}
            />
          ))}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
});
