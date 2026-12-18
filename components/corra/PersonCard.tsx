import type { ReactElement } from 'react';
import { Avatar } from '@/components/Avatar';
import { ListRow } from '@/components/ListRow';
import { avatarPublicUrl } from '@/lib/avatar';
import { phaseLabel } from '@/lib/corraPhase';
import { sizes } from '@/theme';
import type { PersonSummary } from '@/types/corra';

interface PersonCardProps {
  person: PersonSummary;
  divider?: boolean;
  onPress: () => void;
}

export function PersonCard({ person, divider = false, onPress }: PersonCardProps): ReactElement {
  const phase = phaseLabel(person.phase, person.planWeek);
  const attended = person.eventsAttended === 1 ? '1 evento' : `${person.eventsAttended} eventos`;
  return (
    <ListRow
      title={person.firstName}
      subtitle={`${phase} · ${attended}`}
      leading={<Avatar uri={avatarPublicUrl(person.avatarPath)} size={sizes.badgeLg} />}
      showChevron
      divider={divider}
      accessibilityLabel={`${person.firstName}, ${phase}, compareceu a ${attended}`}
      accessibilityHint="Abre o perfil"
      onPress={onPress}
    />
  );
}
