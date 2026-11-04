import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { discardOwnActiveSession, discardResumable, loadResumableSession } from '@/lib/activeSession';
import { setResumePromptOpen, setResuming } from '@/lib/resumePrompt';

interface ResumeGate {
  ready: boolean;
  onboardingDone: boolean;
}

export function useResumeWorkout({ ready, onboardingDone }: ResumeGate): void {
  const router = useRouter();
  const { askResume } = useWorkoutDialogs();
  const checkedRef = useRef<boolean>(false);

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
        if (!resumable) return;
        const resume = await askResume();
        if (resume) {
          setResuming(true);
          router.push({ pathname: '/workout/[id]', params: { id: 'atual', resume: '1', decided: '1' } });
        } else {
          await discardResumable(resumable);
        }
      } finally {
        setResumePromptOpen(false);
      }
    };
    void check();
  }, [ready, onboardingDone, askResume, router]);
}
