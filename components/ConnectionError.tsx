import type { ReactElement } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Text } from '@/components/Text';
import { OFFLINE_MESSAGE } from '@/lib/offlineMessage';
import { useTheme } from '@/hooks/useTheme';
import { spacing } from '@/theme';

interface ConnectionErrorProps {
  title: string;
  onRetry: () => void;
}

export function ConnectionError({ title, onRetry }: ConnectionErrorProps): ReactElement {
  const { colors } = useTheme();
  return (
    <Card>
      <Text variant="captionStrong">{title}</Text>
      <Text variant="caption" color={colors.textSecondary} style={{ marginVertical: spacing.sm }}>
        {OFFLINE_MESSAGE}
      </Text>
      <Button label="Tentar novamente" variant="text" onPress={onRetry} />
    </Card>
  );
}
