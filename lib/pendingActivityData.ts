import { writeQueue } from '@/lib/activityQueueStorage';
import { clearRejections } from '@/lib/activityRejections';
import { clearPendingSamples } from '@/lib/activitySamples';
import { clearPendingEfforts } from '@/lib/perceivedEffort';

export async function clearPendingActivityData(): Promise<void> {
  await writeQueue([]);
  await clearPendingEfforts();
  await clearPendingSamples();
  await clearRejections();
}
