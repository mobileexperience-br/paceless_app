import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActivityDraft } from '@/lib/activities';
import {
  currentUserId,
  enqueueActivity,
  insertActivity,
  notifyActivitiesChanged,
} from '@/lib/activityQueue';
import { useSession } from '@/hooks/useSession';
import { exportToHealthHub } from '@/lib/healthExport';
import { enqueueSamples, persistSamples } from '@/lib/activitySamples';
import { withTimeout } from '@/lib/timeout';
import type { HeartRateSample } from '@/types/heartRate';

const SAMPLES_TIMEOUT_MS = 10000;

export type SaveResult = 'saved' | 'saved_unlinked' | 'queued' | 'quota' | 'failed';

export type NewActivity = Omit<ActivityDraft, 'user_id'>;

interface UseSaveActivity {
  saving: boolean;
  save: (activity: NewActivity, samples?: HeartRateSample[]) => Promise<SaveResult>;
}

async function persistSamplesOrQueue(activityId: string, userId: string, samples: HeartRateSample[]): Promise<void> {
  try {
    await withTimeout(persistSamples(activityId, userId, samples), SAMPLES_TIMEOUT_MS);
  } catch {
    await enqueueSamples(activityId, userId, samples);
  }
}

export function useSaveActivity(): UseSaveActivity {
  const { user } = useSession();
  const userIdRef = useRef<string | null>(user?.id ?? null);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    if (user) userIdRef.current = user.id;
  }, [user]);

  const save = useCallback(async (activity: NewActivity, samples: HeartRateSample[] = []): Promise<SaveResult> => {
    setSaving(true);
    try {
      const userId = userIdRef.current ?? (await currentUserId());
      if (userId === null) return 'failed';
      const draft: ActivityDraft = { ...activity, user_id: userId };
      const outcome = await insertActivity(draft);
      if (outcome === 'rejected') return 'failed';
      if (outcome === 'sent' || outcome === 'sent_unlinked') {
        notifyActivitiesChanged();
        void exportToHealthHub(draft);
        await persistSamplesOrQueue(draft.id, userId, samples);
        return outcome === 'sent_unlinked' ? 'saved_unlinked' : 'saved';
      }
      if (!(await enqueueActivity(draft))) return 'failed';
      if (samples.length > 0) await enqueueSamples(draft.id, userId, samples);
      return outcome === 'quota' ? 'quota' : 'queued';
    } finally {
      setSaving(false);
    }
  }, []);

  return { saving, save };
}
