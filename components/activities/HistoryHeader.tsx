import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Trophy } from 'lucide-react-native';
import { Card } from '@/components/Card';
import { ListRow } from '@/components/ListRow';
import { StatRow, type Stat } from '@/components/StatRow';
import { InlineError } from '@/components/InlineError';
import { Text } from '@/components/Text';
import { formatDuration, formatWeekDistance } from '@/lib/activityStats';
import { distanceLabel } from '@/lib/units';
import { layout, radius, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { usePreferences } from '@/hooks/usePreferences';
import type { ProgressTotals } from '@/types/progress';

interface HistoryHeaderProps {
  weekStats: Stat[] | null;
  total: ProgressTotals | null;
  showError: boolean;
  loading: boolean;
}

export function HistoryHeader({ weekStats, total, showError, loading }: HistoryHeaderProps): ReactElement {
  const { colors } = useTheme();
  const { distanceUnit } = usePreferences();
  const router = useRouter();
  const totalStats: Stat[] = total
    ? [
        { value: String(total.sessions), label: 'Treinos' },
        {
          value: formatWeekDistance(total.distanceMeters, distanceUnit),
          label: distanceLabel(distanceUnit),
        },
        { value: formatDuration(total.durationSeconds), label: 'Tempo' },
      ]
    : [];

  return (
    <View style={styles.header}>
      {loading ? (
        <Card>
          <View accessible accessibilityLabel="Carregando resumo" style={[styles.skeletonLine, { backgroundColor: colors.track }]} />
          <View style={[styles.skeletonBlock, { backgroundColor: colors.track }]} />
        </Card>
      ) : null}

      {!loading && weekStats ? (
        <>
          <Text variant="captionStrong">Esta semana</Text>
          <Card>
            <StatRow stats={weekStats} />
          </Card>
        </>
      ) : null}

      {!loading && total ? (
        <>
          <Text variant="captionStrong">Desde o início</Text>
          <Card>
            <StatRow stats={totalStats} />
          </Card>
        </>
      ) : null}

      <Card flush>
        <ListRow
          title="Conquistas"
          leading={
            <Trophy size={sizes.iconLg} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
          }
          showChevron
          onPress={() => { router.push('/achievements'); }}
        />
      </Card>

      <InlineError message={showError ? 'Não foi possível carregar seus treinos.' : null} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: layout.cardGap,
    marginBottom: layout.cardGap,
  },
  skeletonLine: {
    height: spacing.md,
    width: '40%',
    borderRadius: radius.sm,
  },
  skeletonBlock: {
    marginTop: spacing.lg,
    height: spacing.huge,
    borderRadius: radius.md,
  },
});
