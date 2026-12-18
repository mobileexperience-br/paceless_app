import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Calendar, MapPin, Star, Users } from 'lucide-react-native';
import { Card, Text } from '@/components';
import { PhaseBadge, TagBadge } from '@/components/corra/PhaseBadge';
import { formatEventDate, spokenDuration, spokenEventDate } from '@/lib/corraFormat';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { EventDetail } from '@/types/corra';

function historyText(event: EventDetail): string {
  const done = event.creatorEventsDone === 1 ? '1 evento realizado' : `${event.creatorEventsDone} eventos realizados`;
  if (event.creatorAttendanceRate === null) return done;
  return `${done} · comparecimento de ${Math.round(event.creatorAttendanceRate * 100)}%`;
}

export function EventInfoCard({ event }: { event: EventDetail }): ReactElement {
  const { colors } = useTheme();
  const icon = { size: sizes.iconSm, color: colors.textSecondary, strokeWidth: sizes.iconStroke };
  return (
    <Card style={styles.card}>
      <View style={styles.badges}>
        <PhaseBadge phase={event.phase} />
        {event.isOfficial ? <TagBadge text="Oficial Paceless" /> : null}
        {event.accessibleRoute ? <TagBadge text="Percurso plano/acessível" /> : null}
      </View>
      <Text variant="title3" header>
        {event.title}
      </Text>
      <View style={styles.row} accessible accessibilityLabel={`${spokenEventDate(event.startsAt)}, duração de ${spokenDuration(event.durationMin)}`}>
        <Calendar {...icon} />
        <Text variant="caption">{`${formatEventDate(event.startsAt)} · ${event.durationMin} min`}</Text>
      </View>
      <View style={styles.row}>
        <MapPin {...icon} />
        <Text variant="caption">{event.meetingPoint ? `${event.meetingPoint} · ${event.neighborhood}` : `${event.neighborhood} · local exato após confirmar`}</Text>
      </View>
      <View style={styles.row}>
        <Users {...icon} />
        <Text variant="caption">{`${event.participantCount} de ${event.capacity} confirmados`}</Text>
      </View>
      <View style={styles.row}>
        <Star {...icon} />
        <Text variant="caption" color={colors.textSecondary}>
          {`Criado por ${event.creatorFirstName} · ${historyText(event)}`}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
