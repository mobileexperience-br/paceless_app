import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useDialog } from '@/hooks/useDialog';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { discardResumable, loadResumableSession, type ResumableSession } from '@/lib/activeSession';
import { setResuming } from '@/lib/resumePrompt';
import { isWorkoutMounted, isWorkoutStartAuthorized } from '@/lib/workoutPresence';

interface ResumableWorkout {
  ready: boolean;
  resumed: ResumableSession | null;
}

export function useResumableWorkout(
  resume: string | undefined,
  session: string | undefined,
  decided: boolean,
): ResumableWorkout {
  const router = useRouter();
  const { alert } = useDialog();
  const { askResume } = useWorkoutDialogs();
  const [resumed, setResumed] = useState<ResumableSession | null>(null);
  const [ready, setReady] = useState<boolean>(resume !== '1');
  const checkedRef = useRef<boolean>(false);
  const [startAuthorized] = useState<boolean>(() => isWorkoutStartAuthorized());
  const external = resume !== '1' && !startAuthorized;

  useEffect(() => {
    if (external) router.replace('/');
  }, [external, router]);

  useEffect(() => {
    if (resume !== '1' || checkedRef.current) return;
    checkedRef.current = true;
    void loadResumableSession().then((loaded) => {
      if (loaded !== null) {
        if (decided) {
          setResumed(loaded);
          setReady(true);
          return;
        }
        void askResume().then(async (resumeNow) => {
          if (resumeNow) {
            setResumed(loaded);
            setReady(true);
            return;
          }
          await discardResumable(loaded);
          setResuming(false);
          router.back();
        });
        return;
      }
      if (isWorkoutMounted()) {
        setResuming(false);
        setReady(true);
        return;
      }
      setResuming(false);
      if (session !== undefined) {
        router.replace({ pathname: '/workout/[id]', params: { id: 'atual', session } });
        return;
      }
      void alert({
        title: 'Nada para retomar',
        message: 'Não encontramos um treino em andamento. Inicie um novo treino.',
        tone: 'dark',
      }).then(() => {
        router.back();
      });
    });
  }, [resume, session, decided, router, alert, askResume]);

  return { ready: ready && !external, resumed };
}
