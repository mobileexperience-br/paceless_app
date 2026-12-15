import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/Card';
import { SkeletonBlock, SkeletonPulse } from '@/components/motion/Skeleton';
import { layout, radius, sizes, spacing, typography } from '@/theme';

const ROWS = [0, 1, 2, 3];
const ROW_MIN_HEIGHT = 72;

export function ActivityListSkeleton(): ReactElement {
  return (
    <SkeletonPulse accessibilityLabel="Carregando atividades">
      <View style={styles.list}>
        {ROWS.map((row) => (
          <Card key={row} style={styles.row}>
            <SkeletonBlock width={sizes.badgeLg} height={sizes.badgeLg} rounded={radius.full} />
            <View style={styles.text}>
              <SkeletonBlock width="60%" height={typography.bodyStrong.fontSize ?? spacing.lg} />
              <SkeletonBlock width="40%" height={typography.caption.fontSize ?? spacing.md} />
            </View>
          </Card>
        ))}
      </View>
    </SkeletonPulse>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: layout.cardGap,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: ROW_MIN_HEIGHT,
  },
  text: {
    flex: 1,
    gap: spacing.sm,
  },
});
