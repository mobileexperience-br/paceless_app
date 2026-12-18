import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { PainCheck } from '@/components/workout/PainCheck';
import { PerceivedEffortPicker } from '@/components/workout/PerceivedEffortPicker';
import type { PerceivedEffort } from '@/lib/activities';
import type { SummaryStatus } from '@/lib/workoutSummary';
import { layout } from '@/theme';

interface SessionFeedbackProps {
  activityId: string;
  sessionId: string | null;
  unsavedRef: { current: PerceivedEffort | null };
  status: SummaryStatus;
}

export function SessionFeedback({ activityId, sessionId, unsavedRef, status }: SessionFeedbackProps): ReactElement {
  const linked = status === 'saved';
  return (
    <View style={styles.block}>
      <PerceivedEffortPicker activityId={activityId} unsavedRef={unsavedRef} synced={linked || status === 'saved_unlinked'} />
      {linked ? <PainCheck sessionId={sessionId} activityId={activityId} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: layout.sectionGap,
  },
});
