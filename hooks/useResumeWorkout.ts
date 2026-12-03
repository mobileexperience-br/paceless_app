import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import {
  discardOwnActiveSession,
  discardResumable,
  loadResumableSession,
  markResumePrompted,
  readResumePrompted,
} from '@/lib/activeSession';
import { launchResumeMessage, shouldPromptLaunchResume } from '@/lib/launchResume';
import { setResumePromptOpen, setResuming } from '@/lib/resumePrompt';

interface ResumeGate {
  ready: boolean;
  onboardingDone: boolean;
}

const OWNERSHIP_RETRY_MS = 3000;
const MAX_OWNERSHIP_RETRIES = 10;

export function useResumeWorkout({ ready, onboardingDone }: ResumeGate): void {
  const router = useRouter();
  const { askLaunchResume } = useWorkoutDialogs();
  const checkedRef = useRef<boolean>(false);
  const attemptsRef = useRef<number>(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [attempt, setAttempt] = useState<number>(0);

  useEffect(() => {
    return (): void => {
      if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!ready || checkedRef.current) return;
    checkedRef.current = true;
    const check = async (): Promise<void> => {
      if (!onboardingDone) {
        await discardOwnActiveSession();
        return;
      }
      setResumePromptOpen(true);
      try {
        const resumable = await loadResumableSession();
        if (resumable === null) return;
        if (resumable.ownershipUnknown && attemptsRef.current < MAX_OWNERSHIP_RETRIES) {
          attemptsRef.current += 1;
          checkedRef.current = false;
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            setAttempt((value) => value + 1);
          }, OWNERSHIP_RETRY_MS);
          return;
        }
        const { activityId } = resumable.session;
        if (!shouldPromptLaunchResume(activityId, await readResumePrompted())) return;
        await markResumePrompted(activityId);
        const choice = await askLaunchResume(launchResumeMessage(resumable.stopwatch.accumulatedMs));
        if (choice === 'resume') {
          setResuming(true);
          router.push({ pathname: '/workout/[id]', params: { id: 'atual', resume: '1', decided: '1' } });
        } else if (choice === 'discard') {
          await discardResumable(resumable);
        }
      } finally {
        setResumePromptOpen(false);
      }
    };
    void check();
  }, [ready, onboardingDone, askLaunchResume, router, attempt]);
}
