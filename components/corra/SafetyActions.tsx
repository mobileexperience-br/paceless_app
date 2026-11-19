import type { ReactElement } from 'react';
import { Flag, Phone, Share2 } from 'lucide-react-native';
import { Card } from '@/components/Card';
import { ListRow } from '@/components/ListRow';
import { callEmergency, shareWithTrustedContact } from '@/lib/corraShare';
import type { ShareableMeeting } from '@/lib/corraShareText';
import { sizes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface SafetyActionsProps {
  meeting: ShareableMeeting;
  onReport: () => void;
}

export function SafetyActions({ meeting, onReport }: SafetyActionsProps): ReactElement {
  const { colors } = useTheme();
  const icon = { size: sizes.iconMd, strokeWidth: sizes.iconStroke };
  return (
    <Card flush>
      <ListRow
        title="Compartilhar com contato de confiança"
        leading={<Share2 {...icon} color={colors.ink} />}
        divider
        accessibilityLabel="Compartilhar local e horário com um contato de confiança"
        onPress={() => void shareWithTrustedContact(meeting)}
      />
      <ListRow
        title="Ligar 190"
        leading={<Phone {...icon} color={colors.danger} />}
        tone="danger"
        divider
        accessibilityLabel="Ligar para a polícia, 1 9 0"
        onPress={() => void callEmergency()}
      />
      <ListRow
        title="Denunciar"
        leading={<Flag {...icon} color={colors.ink} />}
        accessibilityLabel="Denunciar"
        onPress={onReport}
      />
    </Card>
  );
}
