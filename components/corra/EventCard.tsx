import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Calendar, MapPin, Users } from 'lucide-react-native';
import { Card } from '@/components/Card';
import { Text } from '@/components/Text';
import { PhaseBadge, TagBadge } from '@/components/corra/PhaseBadge';
import { formatEventDate, spokenDuration, spokenEventDate } from '@/lib/corraFormat';
import { phaseLabels } from '@/lib/corraPhase';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { EventSummary } from '@/types/corra';

interface EventCardProps {
  event: EventSummary;
  onPress: () => void;
}

export function EventCard({ event, onPress }: EventCardProps): ReactElement {
  const { colors } = useTheme();
  const icon = { size: sizes.iconSm, color: colors.textSecondary, strokeWidth: sizes.iconStroke };
  const spoken = [
    event.title,
    phaseLabels[event.phase],
    spokenEventDate(event.startsAt),
    `duração de ${spokenDuration(event.durationMin)}`,
    `bairro ${event.neighborhood}`,
    `${event.participantCount} de ${event.capacity} confirmados`,
    event.accessibleRoute ? 'percurso plano e acessível' : '',
    event.isOfficial ? 'evento oficial do Paceless' : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} accessibilityHint="Abre os detalhes do evento">
      <Card style={styles.card}>
        <View style={styles.badges}>
          <PhaseBadge phase={event.phase} />
          {event.isOfficial ? <TagBadge text="Oficial Paceless" /> : null}
          {event.accessibleRoute ? <TagBadge text="Percurso plano/acessível" /> : null}
        </View>
        <Text variant="bodyStrong">{event.title}</Text>
        <View style={styles.row}>
          <Calendar {...icon} />
          <Text variant="caption" color={colors.textSecondary}>
            {formatEventDate(event.startsAt)}
          </Text>
        </View>
        <View style={styles.row}>
          <MapPin {...icon} />
          <Text variant="caption" color={colors.textSecondary}>
            {event.neighborhood}
          </Text>
        </View>
        <View style={styles.row}>
          <Users {...icon} />
          <Text variant="caption" color={colors.textSecondary}>
            {`${event.participantCount}/${event.capacity} confirmados · por ${event.creatorFirstName}`}
          </Text>
        </View>
      </Card>
    </Pressable>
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
