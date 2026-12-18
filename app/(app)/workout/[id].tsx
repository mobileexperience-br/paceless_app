import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useSafeKeepAwake } from '@/hooks/useSafeKeepAwake';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusedSystemBars } from '@/components/SystemBars';
import { SlideToFinish } from '@/components/workout/SlideToFinish';
import { WorkoutControls } from '@/components/workout/WorkoutControls';
import { WorkoutMenu } from '@/components/workout/WorkoutMenu';
import { WorkoutHeading } from '@/components/workout/WorkoutHeading';
import { WorkoutTopBar } from '@/components/workout/WorkoutTopBar';
import { WorkoutStatsBlock } from '@/components/workout/WorkoutStatsBlock';
import { BlockGuide } from '@/components/workout/BlockGuide';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { useActiveSessionSync } from '@/hooks/useActiveSessionSync';
import { useWorkoutAnalytics } from '@/hooks/useWorkoutAnalytics';
import { track } from '@/lib/analytics';
import { analyticsSessionId } from '@/lib/analyticsRules';
import { useMountedHardwareBack } from '@/hooks/useHardwareBack';
import { useWorkoutDiscard } from '@/hooks/useWorkoutDiscard';
import { usePlanSessionReporter } from '@/hooks/usePlanSessionReporter';
import { useRunTracker } from '@/hooks/useRunTracker';
import { reportPlanSession } from '@/lib/planSessionRpc';
import { SavingOverlay } from '@/components/workout/SavingOverlay';
import { useWorkoutFinish } from '@/hooks/useWorkoutFinish';
import { useWorkoutPresence } from '@/hooks/useWorkoutPresence';
import { useWorkoutNotification } from '@/hooks/useWorkoutNotification';
import { useWorkoutHeartRate } from '@/hooks/useWorkoutHeartRate';
import { formatElapsed, useStopwatch } from '@/hooks/useStopwatch';
import { usePreferences } from '@/hooks/usePreferences';
import { useSessionGuide } from '@/hooks/usePlanBlocks';
import { useResumableWorkout } from '@/hooks/useResumableWorkout';
import { useWallClock } from '@/hooks/useWallClock';
import { useResumeBanner, useWorkoutLock } from '@/hooks/useWorkoutLock';
import { ResumeBanner } from '@/components/workout/ResumeBanner';
import { guardLocked } from '@/lib/workoutLock';
import { useSession } from '@/hooks/useSession';
import type { ResumableSession } from '@/lib/activeSession';
import type { WorkoutType } from '@/lib/activities';
import { splitMetersFor } from '@/lib/splits';
import { workoutScreenStyles as styles } from '@/components/workout/workoutScreenStyles';
import { workout } from '@/theme';
import { ThemeScope } from '@/providers/ThemeProvider';
import type { DistanceUnit } from '@/types/preferences';

const MS_PER_SECOND = 1000;

function WorkoutContent({ resumed, planSessionId, userId }: { resumed: ResumableSession | null; planSessionId: string | null; userId: string }): ReactElement {
  useSafeKeepAwake('workout');
  const router = useRouter();
  useWorkoutPresence();
  const { showGpsHelp } = useWorkoutDialogs();
  const preferences = usePreferences();
  const [distanceUnit] = useState<DistanceUnit>(preferences.distanceUnit);
  const [maxHeartRate] = useState<number | null>(preferences.maxHeartRate);
  const insets = useSafeAreaInsets();
  const { state, elapsedMs, running, start, pause, resume } = useStopwatch(resumed?.stopwatch);
  const lock = useWorkoutLock();
  const { locked, onLockedPress } = lock;
  const [menuView, setMenuView] = useState<'closed' | 'menu' | 'types'>('closed');
  const [type, setType] = useState<WorkoutType>(resumed?.session.type ?? 'run');
  const startedAtRef = useRef<Date>(resumed ? new Date(resumed.session.startedAt) : new Date());
  const [userPlanWorkoutId] = useState<string | null>(() => resumed?.session.userPlanWorkoutId ?? planSessionId);
  const [activityId] = useState<string>(() => resumed?.session.activityId ?? randomUUID());
  const [wallStartMs] = useState<number>(() => resumed?.session.startedAt ?? Date.now());
  const { guide, blocks, title: sessionTitle } = useSessionGuide(userPlanWorkoutId, resumed?.session.guide ?? null);
  const totalMs = useWallClock(wallStartMs);
  const showResume = useResumeBanner(resumed !== null, running);
  const elapsedSeconds = Math.floor(elapsedMs / MS_PER_SECOND);
  const tracker = useRunTracker({
    active: running,
    elapsedSeconds,
    splitMeters: splitMetersFor(distanceUnit),
    restored: resumed?.session.track ?? null,
  });
  const { close: closeSync, clear } = useActiveSessionSync({
    startedAtRef,
    userId,
    activityId,
    type,
    userPlanWorkoutId,
    stopwatch: state, locked,
    track: tracker.track,
    guide,
  });
  const heartRate = useWorkoutHeartRate({ running, startedAtRef, maxHeartRate, sessionKey: activityId });
  const { finishing, finished, saving, requestFinish } = useWorkoutFinish({
    activityId,
    type,
    startedAtRef,
    userPlanWorkoutId,
    sessionTitle,
    elapsedSeconds,
    tracker,
    distanceUnit,
    pause,
    clearSession: clear, closeSync,
    heartRate,
    running,
    resume,
  });

  usePlanSessionReporter(userPlanWorkoutId, running);
  useWorkoutAnalytics({ sessionId: analyticsSessionId(userPlanWorkoutId, activityId), type, running, resumed: resumed !== null, finishing, elapsedSeconds });

  useEffect(() => {
    if (resumed) return;
    startedAtRef.current = new Date();
    start();
  }, [start, resumed]);

  const leave = (): void => {
    track('workout_interrupted', { session_id: analyticsSessionId(userPlanWorkoutId, activityId), reason_optional: 'discarded' });
    void clear();
    heartRate.discard();
    void tracker.stop();
    if (userPlanWorkoutId !== null) void reportPlanSession(userPlanWorkoutId, 'interrupted', 'discarded');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const finishLocked = finishing || finished;
  useWorkoutNotification({ type, stopwatch: state, tracker, bpm: heartRate.bpm, strapLost: heartRate.status === 'reconnecting' || heartRate.status === 'bluetoothOff', unit: distanceUnit, enabled: !finishLocked, onPause: pause, onResume: resume, onFinish: requestFinish });
  const discardIfIdle = useWorkoutDiscard(leave, finishLocked);

  useMountedHardwareBack((): void => { if (!locked) discardIfIdle(); });

  return (
    <View style={styles.root}>
      <FocusedSystemBars scheme="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe} importantForAccessibility={menuView === 'closed' ? 'auto' : 'no-hide-descendants'}>
        <WorkoutTopBar
          disabled={finishLocked}
          locked={locked}
          onLockedPress={onLockedPress}
          onBack={discardIfIdle}
          onMore={() => {
            setMenuView('menu');
          }}
        />

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <WorkoutHeading
            type={type}
            formatted={formatElapsed(elapsedMs)}
            totalFormatted={formatElapsed(Math.max(totalMs, elapsedMs))}
            paused={!running}
            typeDisabled={locked || userPlanWorkoutId !== null}
            sessionTitle={sessionTitle}
            onPressType={() => {
              setMenuView('types');
            }}
          />

          <BlockGuide blocks={blocks} activeSeconds={elapsedSeconds} paused={!running} />

          <WorkoutStatsBlock tracker={tracker} distanceUnit={distanceUnit} heartRate={heartRate} />
        </ScrollView>

        <View style={styles.controls}>
          <ResumeBanner visible={showResume} locked={locked} onContinue={guardLocked(locked, resume, onLockedPress)} onFinish={guardLocked(locked, requestFinish, onLockedPress)} />
          <WorkoutControls paused={!running} lock={lock} onTogglePause={running ? pause : resume} onStop={requestFinish} />
        </View>

        <View style={{ paddingBottom: insets.bottom + workout.sliderBottomGap }}>
          <SlideToFinish disabled={finishing} locked={locked} onFinish={requestFinish} onLockedPress={onLockedPress} />
        </View>
      </SafeAreaView>

      <SavingOverlay visible={saving} />

      <WorkoutMenu
        visible={menuView !== 'closed'}
        view={menuView === 'types' ? 'types' : 'menu'}
        onViewChange={setMenuView}
        type={type}
        typeDisabled={locked || userPlanWorkoutId !== null}
        onClose={() => {
          setMenuView('closed');
        }}
        onSelectType={setType}
        onDiscard={discardIfIdle}
        onHelp={showGpsHelp}
      />
    </View>
  );
}

export default function WorkoutScreen(): ReactElement | null {
  const { resume, session, decided } = useLocalSearchParams<{ resume?: string; session?: string; decided?: string }>();
  const { ready, resumed } = useResumableWorkout(resume, session, decided === '1');
  const { user } = useSession();

  if (!ready || user === null) return null;
  return <ThemeScope scheme="dark"><WorkoutContent resumed={resumed} planSessionId={session ?? null} userId={user.id} /></ThemeScope>;
}
