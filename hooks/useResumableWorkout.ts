import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useDialog } from '@/hooks/useDialog';
import { loadResumableSession, type ResumableSession } from '@/lib/activeSession';
import { isWorkoutMounted } from '@/lib/workoutPresence';

interface ResumableWorkout {
  ready: boolean;
  resumed: ResumableSession | null;
}

export function useResumableWorkout(resume: string | undefined, session: string | undefined): ResumableWorkout {
  const router = useRouter();
  const { alert } = useDialog();
  const [resumed, setResumed] = useState<ResumableSession | null>(null);
  const [ready, setReady] = useState<boolean>(resume !== '1');
  const checkedRef = useRef<boolean>(false);

  useEffect(() => {
    if (resume !== '1' || checkedRef.current) return;
    checkedRef.current = true;
    void loadResumableSession().then((loaded) => {
      if (loaded !== null) {
        setResumed(loaded);
        setReady(true);
        return;
      }
      if (isWorkoutMounted()) {
        setReady(true);
        return;
      }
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
  }, [resume, session, router, alert]);

  return { ready, resumed };
}
