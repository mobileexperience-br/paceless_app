import { useState, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, EmptyState, InlineError, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { EventInfoCard } from '@/components/corra/EventInfoCard';
import { PersonCard } from '@/components/corra/PersonCard';
import { ReportSheet } from '@/components/corra/ReportSheet';
import { SafetyActions } from '@/components/corra/SafetyActions';
import type { ReportInput } from '@/lib/corraApi';
import { useCorraEvent } from '@/hooks/useCorraEvent';
import { useCorraEventActions } from '@/hooks/useCorraEventActions';
import { useSession } from '@/hooks/useSession';
import { useCorraNow } from '@/hooks/useCorraNow';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

type ReportTarget = Omit<ReportInput, 'reason' | 'details'>;

export default function EventDetailScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = typeof id === 'string' ? id : '';
  const { data, loading, error, reload } = useCorraEvent(eventId || null);
  const actions = useCorraEventActions(eventId, user?.id ?? null, reload);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const event = data.event;
  const now = useCorraNow();

  const renderBody = (): ReactElement => {
    if (loading && !event) return <ActivityIndicator color={colors.primaryDeep} style={styles.loader} accessibilityLabel="Carregando evento" />;
    if (!event) return <EmptyState title="Evento indisponível" description={error ?? 'Ele pode ter sido cancelado ou removido.'} />;
    const mine = event.creatorId === user?.id;
    const started = event.startsAt.getTime() <= now;
    const full = event.participantCount >= event.capacity;
    const scheduled = event.status === 'scheduled';
    return (
      <>
        <EventInfoCard event={event} />
        <InlineError message={error} />
        {!scheduled ? <Text variant="bodyStrong" color={colors.danger}>{event.status === 'cancelled' ? 'Evento cancelado' : 'Evento encerrado'}</Text> : null}
        {!event.joined && scheduled && !started ? (
          <Button label={full ? 'Evento lotado' : 'Confirmar presença'} disabled={full || actions.busy} onPress={() => void actions.join()} />
        ) : null}
        {event.joined ? (
          <Card flush>
            <ListRow
              title="Mural do evento"
              leading={<MessageCircle size={sizes.iconMd} color={colors.ink} strokeWidth={sizes.iconStroke} />}
              showChevron
              divider={started}
              onPress={() => { router.push(`/corra/events/${event.id}/board`); }}
            />
            {started ? <ListRow title="Check-in e avaliação" showChevron onPress={() => { router.push(`/corra/events/${event.id}/checkin`); }} /> : null}
          </Card>
        ) : null}
        {data.people.length > 0 ? (
          <>
            <Text variant="captionStrong">Confirmados</Text>
            <Card flush>
              {data.people.map((person, index) => (
                <PersonCard
                  key={person.userId}
                  person={person}
                  divider={index < data.people.length - 1}
                  onPress={() => { if (person.userId !== user?.id) router.push(`/corra/people/${person.userId}`); }}
                />
              ))}
            </Card>
          </>
        ) : null}
        <SafetyActions
          meeting={{ title: event.title, startsAt: event.startsAt, place: event.meetingPoint ?? event.neighborhood, withName: null }}
          onReport={() => { setReportTarget({ eventId: event.id }); }}
        />
        {event.joined && !mine && scheduled && !started ? <Button label="Sair do evento" variant="text" onPress={() => void actions.leave()} /> : null}
        {mine && scheduled && !started ? <Button label="Cancelar evento" variant="danger" onPress={() => void actions.cancel()} /> : null}
      </>
    );
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Evento" fallbackHref="/corra" />
      <View style={styles.body}>{renderBody()}</View>
      <ReportSheet target={reportTarget} onClose={() => { setReportTarget(null); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: spacing.md,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
