import { useMemo, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, Card, EmptyState, InlineError, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { LoadFailed } from '@/components/corra/LoadFailed';
import { RatingForm } from '@/components/corra/RatingForm';
import { formatEventDate } from '@/lib/corraFormat';
import { useCorraCheckin } from '@/hooks/useCorraCheckin';
import { useCorraEvent } from '@/hooks/useCorraEvent';
import { useSession } from '@/hooks/useSession';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

export default function CheckinScreen(): ReactElement {
  const { colors } = useTheme();
  const { user } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = typeof id === 'string' ? id : '';
  const { data, loading, error, reload } = useCorraEvent(eventId || null);
  const event = data.event;
  const thread = useMemo(() => (eventId ? { eventId } : null), [eventId]);
  const eventUser = useMemo(() => (user && eventId ? { eventId, userId: user.id } : null), [user, eventId]);
  const checkin = useCorraCheckin(event?.joined ? thread : null, event?.startsAt ?? null, eventUser);

  const confirm = async (activityId: string | null): Promise<void> => {
    if (await checkin.confirm(activityId)) await reload();
  };

  const renderBody = (): ReactElement => {
    if (loading && !event) return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando" />;
    if (error && !event) return <LoadFailed message={error} onRetry={() => void reload()} />;
    if (!event?.joined) return <EmptyState title="Check-in indisponível" description="Só quem confirmou presença faz check-in." />;
    return (
      <>
        <Text variant="title3" header>
          {event.title}
        </Text>
        <Text variant="caption" color={colors.textSecondary}>
          {formatEventDate(event.startsAt)}
        </Text>
        <InlineError message={checkin.error} />
        {event.attended ? (
          <Card>
            <Text variant="bodyStrong">Presença confirmada</Text>
            <Text variant="caption" color={colors.textSecondary}>
              {event.activityId ? 'Sua atividade está vinculada ao evento.' : 'Registre a corrida no app para ela contar no seu plano.'}
            </Text>
          </Card>
        ) : (
          <>
            <Text variant="captionStrong">Vincular a atividade registrada</Text>
            <Card flush>
              {checkin.activities.length === 0 ? (
                <ListRow title="Nenhuma atividade perto do horário do evento" subtitle="Registre a corrida pelo app e volte aqui." />
              ) : (
                checkin.activities.map((activity, index) => (
                  <ListRow
                    key={activity.id}
                    title={formatEventDate(activity.startedAt)}
                    subtitle={activity.distanceMeters ? `${(activity.distanceMeters / 1000).toFixed(1)} km` : 'Atividade registrada'}
                    leading={<Check size={sizes.iconMd} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />}
                    divider={index < checkin.activities.length - 1}
                    onPress={() => void confirm(activity.id)}
                  />
                ))
              )}
            </Card>
            <Button label="Confirmar presença sem atividade" variant="secondary" disabled={checkin.busy} onPress={() => void confirm(null)} />
          </>
        )}
        {checkin.rated ? (
          <Text variant="caption" color={colors.textSecondary}>
            Obrigado pela avaliação.
          </Text>
        ) : (
          <RatingForm busy={checkin.busy} error={checkin.ratingError} onSubmit={(score, feltSafe) => void checkin.submitRating(score, feltSafe)} />
        )}
      </>
    );
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Pós-evento" fallbackHref="/corra" />
      <View style={styles.body}>{renderBody()}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: spacing.md,
  },
});
