import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { Card } from '@/components/Card';
import { ListRow } from '@/components/ListRow';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import { pairingRowSubtitle } from '@/lib/strap/strapCopy.ts';
import type { StrapViewModel } from '@/lib/strap/strapView.ts';
import type { ScannedStrap } from '@/types/heartRate';
import { layout, workout } from '@/theme';

interface StrapDeviceListProps {
  devices: ScannedStrap[];
  selectedId: string | null;
  model: StrapViewModel;
  hasReading: boolean;
  onSelect: (device: ScannedStrap) => void;
}

export function StrapDeviceList({ devices, selectedId, model, hasReading, onSelect }: StrapDeviceListProps): ReactElement {
  const { colors } = useTheme();
  const trailing = (): ReactElement => {
    if (!hasReading || model.bpm === null) return <ActivityIndicator color={colors.primary} style={styles.spinner} />;
    return (
      <Text variant="metric" color={colors.primary} style={model.dimmed ? styles.dimmed : undefined}>
        {model.bpm}
      </Text>
    );
  };
  return (
    <Card flush>
      {devices.map((device, index) => {
        const selected = device.id === selectedId;
        return (
          <ListRow
            key={device.id}
            title={device.name}
            subtitle={selected ? pairingRowSubtitle(model, hasReading) : ''}
            divider={index < devices.length - 1}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => {
              onSelect(device);
            }}
            trailing={selected ? trailing() : null}
          />
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  spinner: {
    marginHorizontal: layout.cardPadding / 2,
  },
  dimmed: {
    opacity: workout.disabledOpacity,
  },
});
