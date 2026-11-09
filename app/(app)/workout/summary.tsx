import { useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { AlertTriangle, CalendarCheck, Check, CloudOff, HeartOff } from 'lucide-react-native';
import { Button, FocusedSystemBars, Screen, StatRow, Text, type Stat } from '@/components';
import { HeartRateSummaryCard } from '@/components/workout/HeartRateSummaryCard';
import { SplitsTable } from '@/components/workout/SplitsTable';
import { PerceivedEffortPicker } from '@/components/workout/PerceivedEffortPicker';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { useSaveActivity } from '@/hooks/useSaveActivity';
import { useSummaryExit } from '@/hooks/useSummaryExit';
import { settlePlanSession } from '@/lib/planSessionRpc';
import { settlesPlanSession } from '@/lib/planSettlement';
import { usePlanNotice } from '@/hooks/usePlanNotice';
import { useQueuedSync } from '@/hooks/useQueuedSync';
import { formatElapsed } from '@/hooks/useStopwatch';
import { activityLabels, type PerceivedEffort } from '@/lib/activities';
import { trackWorkoutCompleted } from '@/lib/workoutCompletedAnalytics';
import { distanceLabel, formatDistanceStat } from '@/lib/units';
import { paceValue } from '@/components/workout/workoutStats';
import {
  formatWorkoutDateTime,
  getWorkoutSummary,
  setWorkoutSummary,
  type SummaryStatus,
} from '@/lib/workoutSummary';
import { queuedOutcomeStatus, statusMessages } from '@/components/workout/summaryMessages';
import { layout, sizes, spacing, workout } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { ThemeScope } from '@/providers/ThemeProvider';

function WorkoutSummaryContent(): ReactElement {
  const { colors } = useTheme();
  const { showGpsHelp } = useWorkoutDialogs();
  const { save, saving } = useSaveActivity();
  const summary = getWorkoutSummary();
  const [status, setStatus] = useState<SummaryStatus>(summary?.status ?? 'failed');
  const unsavedEffortRef = useRef<PerceivedEffort | null>(null);
  const finish = useSummaryExit({
    failed: status === 'failed',
    discardSession: summary?.discardSession ?? ((): Promise<void> => Promise.resolve()),
    activityId: summary?.draft.id ?? null,
    unsavedEffort: unsavedEffortRef,
  });
  const awaitingSync = status === 'queued' || status === 'quota';
  useQueuedSync(awaitingSync ? (summary?.draft.id ?? null) : null, (summary?.draft.user_plan_workout_id ?? null) !== null, (outcome) => { setStatus(queuedOutcomeStatus[outcome]); });
  const planNotice = usePlanNotice(summary, status);
  if (!summary) return <Redirect href="/" />;
  const failed = status === 'failed';
  const StatusIcon = failed ? AlertTriangle : awaitingSync ? CloudOff : Check;
  const statusColor = failed ? colors.danger : colors.primary;
  const totalElapsedMs = new Date(summary.draft.ended_at).getTime() - new Date(summary.draft.started_at).getTime();
  const stats: Stat[] = [
    {
      value: formatDistanceStat(summary.distanceMeters === 0 ? null : summary.distanceMeters, summary.distanceUnit),
      label: `Distância (${distanceLabel(summary.distanceUnit)})`,
    },
    { value: formatElapsed(summary.durationSeconds * 1000), label: 'Tempo ativo' },
    { value: paceValue(summary.averagePaceSecondsPerKm, summary.distanceUnit), label: 'Ritmo médio' },
  ];

  const retry = async (): Promise<void> => {
    const result = await save(summary.draft, summary.heartRate?.samples ?? []);
    if (result === 'failed') return;
    trackWorkoutCompleted(summary.draft);
    if (settlesPlanSession(result)) void settlePlanSession(summary.draft.user_plan_workout_id);
    await summary.discardSession();
    setWorkoutSummary({ ...summary, status: result }); setStatus(result);
  };
  return (
    <Screen dark scroll edges={['top', 'bottom', 'left', 'right']}>
      <FocusedSystemBars scheme="dark" />
      <View style={styles.heading}>
        <Text variant="title1" color={colors.ink}>
          {summary.title ?? activityLabels[summary.type]}
        </Text>
        <Text variant="caption" color={colors.textSecondary}>
          {formatWorkoutDateTime(summary.startedAt)}
        </Text>
      </View>

      <View style={styles.status}>
        <StatusIcon size={workout.statusIconSize} color={statusColor} strokeWidth={sizes.iconStroke} />
        <Text variant="caption" color={failed ? colors.danger : colors.ink} style={styles.statusText}>
          {statusMessages[status]}
        </Text>
      </View>
      {planNotice !== null ? (
        <View style={styles.status}>
          <CalendarCheck size={workout.statusIconSize} color={colors.primary} strokeWidth={sizes.iconStroke} />
          <Text variant="caption" color={colors.ink} style={styles.statusText}>
            {planNotice}
          </Text>
        </View>
      ) : null}
      {failed ? (
        <Button
          label={saving ? 'Salvando...' : 'Tentar de novo'}
          disabled={saving}
          onPress={() => {
            void retry();
          }}
          style={styles.retry}
        />
      ) : null}

      <StatRow stats={stats} dark style={styles.stats} />
      <Text variant="caption" color={colors.textSecondary} style={styles.totalTime}>
        {`Tempo total ${formatElapsed(totalElapsedMs)}`}
      </Text>
      {summary.heartRate !== null && summary.heartRate.avg > 0 ? (
        <HeartRateSummaryCard summary={summary.heartRate} />
      ) : (
        <View style={styles.noGps}>
          <HeartOff size={workout.statusIconSize} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />
          <Text variant="caption" color={colors.textSecondary} style={styles.statusText}>
            Frequência cardíaca indisponível
          </Text>
        </View>
      )}

      {summary.distanceMeters === 0 ? (
        <View style={styles.noGps}>
          <Text variant="caption" color={colors.textSecondary} style={styles.statusText}>
            Sem dados de GPS neste treino
          </Text>
          <Button label="Ajuda com GPS" variant="text" onPress={showGpsHelp} />
        </View>
      ) : (
        <>
          <Text variant="title3" color={colors.ink} style={styles.sectionTitle}>
            Parciais
          </Text>
          <SplitsTable splits={summary.splits} unit={summary.distanceUnit} />
        </>
      )}

      {failed ? null : (
        <View style={styles.effort}>
          <PerceivedEffortPicker activityId={summary.draft.id} unsavedRef={unsavedEffortRef} synced={status === 'saved' || status === 'saved_unlinked'} />
        </View>
      )}

      <View style={styles.action}>
        <Button
          label="Concluir"
          onPress={() => {
            void finish();
          }}
        />
      </View>
    </Screen>
  );
}

export default function WorkoutSummaryScreen(): ReactElement {
  return <ThemeScope scheme="dark"><WorkoutSummaryContent /></ThemeScope>;
}

const styles = StyleSheet.create({
  heading: {
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  statusText: {
    flex: 1,
  },
  retry: {
    marginTop: spacing.md,
  },
  stats: {
    marginTop: layout.sectionGap,
  },
  totalTime: {
    marginTop: spacing.sm,
  },
  effort: {
    marginTop: spacing.lg,
  },
  noGps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: layout.sectionGap,
  },
  sectionTitle: {
    marginTop: layout.sectionGap,
    marginBottom: spacing.sm,
  },
  action: {
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
});
