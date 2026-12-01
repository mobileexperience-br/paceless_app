import type { ReactElement } from 'react';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';

interface SectionHeaderProps {
  title: string;
}

export function SectionHeader({ title }: SectionHeaderProps): ReactElement {
  const { colors } = useTheme();
  return (
    <Text variant="captionStrong" color={colors.textSecondary} header>
      {title}
    </Text>
  );
}
