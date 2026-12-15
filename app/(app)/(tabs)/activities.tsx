import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen, ScreenTitle, SegmentedTabs, Text, type Stat } from '@/components';
import { ActivitiesEmpty } from '@/components/activities/ActivitiesEmpty';
import { ActivityListSkeleton } from '@/components/activities/ActivityListSkeleton';
import { ActivityRow } from '@/components/activities/ActivityRow';
import { HistoryHeader } from '@/components/activities/HistoryHeader';
import { ConnectionError } from '@/components/ConnectionError';
import { useActivities } from '@/hooks/useActivities';
import { usePlanWeekStatus } from '@/hooks/usePlanWeekStatus';
import { useProgressSummary } from '@/hooks/useProgressSummary';
import { usePreferences } from '@/hooks/usePreferences';
import type { Activity } from '@/lib/activities';
import {
  activityFilters,
  filterActivities,
  filterShowsDistance,
  formatDuration,
  formatWeekDistance,
  summarizeWeek,
} from '@/lib/activityStats';
import { planWeekWindow } from '@/lib/planWeekWindow';
import { distanceLabel } from '@/lib/units';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

const QUOTA_NOTICE = 'Limite diário de atividades atingido. Os treinos guardados serão enviados quando o limite liberar.';

export default function ActivitiesScreen(): ReactElement {
  const { colors } = useTheme();
  const { distanceUnit } = usePreferences();
  const [filter, setFilter] = useState<string>(activityFilters[0]);
  const { activities, loading, refreshing, error, quotaBlocked, load, refresh } = useActivities();
  const { summary, reload: reloadSummary } = useProgressSummary();
  const { status: weekStatus } = usePlanWeekStatus();

  useFocusEffect(
    useCallback((): void => {
      void load();
    }, [load]),
  );

  const firstLoad = useRef(true);
  useEffect(() => {
    if (!loading && activities.length > 0) firstLoad.current = false;
  }, [loading, activities.length]);

  const now = new Date();
  const visible = useMemo<Activity[]>(
    () => filterActivities(activities, filter),
    [activities, filter],
  );
  const stats = useMemo<Stat[]>(() => {
    const week = summarizeWeek(visible, new Date(), planWeekWindow(weekStatus));
    const distance: Stat[] = filterShowsDistance(filter)
      ? [{ value: formatWeekDistance(week.distanceMeters, distanceUnit), label: distanceLabel(distanceUnit) }]
      : [];
    return [
      { value: String(week.workouts), label: 'Treinos' },
      ...distance,
      { value: formatDuration(week.durationSeconds), label: 'Tempo' },
    ];
  }, [visible, distanceUnit, weekStatus, filter]);

  const header = (
    <>
      {error !== null ? (
        <View style={styles.errorSlot}>
          <ConnectionError
            title="Suas atividades"
            onRetry={() => {
              void load();
              void reloadSummary();
            }}
          />
        </View>
      ) : (
        <HistoryHeader
          loading={loading}
          weekStats={!loading ? stats : null}
          total={!loading && filter === activityFilters[0] ? (summary?.total ?? null) : null}
        />
      )}
      {quotaBlocked ? (
        <Text variant="caption" color={colors.textSecondary} style={styles.quotaNotice}>
          {QUOTA_NOTICE}
        </Text>
      ) : null}
    </>
  );

  return (
    <Screen flush>
      <ScreenTitle title="Atividades" />

      <SegmentedTabs items={activityFilters} value={filter} onChange={setFilter} style={styles.tabs} />

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => <ActivityRow activity={item} now={now} index={index} animateEntrance={firstLoad.current} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? (
            <View>
              <ActivityListSkeleton />
              <Text variant="caption" color={colors.textSecondary} style={styles.waiting}>
                Verificando conexão...
              </Text>
            </View>
          ) : error === null ? (
            <ActivitiesEmpty filter={filter} allFilter={activityFilters[0]} />
          ) : undefined
        }
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { void refresh(); }}
            tintColor={colors.primaryDeep}
            colors={[colors.primaryDeep]}
          />
        }
      />
    </Screen>
  );
}

function Separator(): ReactElement {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  tabs: {
    paddingHorizontal: layout.screenPadding,
  },
  errorSlot: {
    marginBottom: layout.cardGap,
  },
  quotaNotice: {
    marginBottom: layout.cardGap,
  },
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: layout.screenBottom,
  },
  separator: {
    height: layout.cardGap,
  },
  waiting: {
    marginTop: spacing.md,
    textAlign: 'center',
  },
});
