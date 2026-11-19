import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Calendar } from 'lucide-react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { IconBadge } from '@/components/IconBadge';
import { emptyEventsCopy } from '@/lib/corraCopy';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface CorraEmptyStateProps {
  watching: boolean;
  onCreate: () => void;
  onWatch: () => void;
}

export function CorraEmptyState({ watching, onCreate, onWatch }: CorraEmptyStateProps): ReactElement {
  const { colors } = useTheme();
  return (
    <EmptyState
      icon={
        <IconBadge>
          <Calendar size={sizes.iconLg} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
        </IconBadge>
      }
      title={emptyEventsCopy.title}
      description={emptyEventsCopy.description}
      action={
        <View style={styles.actions}>
          <Button label={emptyEventsCopy.create} onPress={onCreate} />
          <Button
            label={watching ? emptyEventsCopy.watching : emptyEventsCopy.watch}
            variant="secondary"
            disabled={watching}
            onPress={onWatch}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
});
