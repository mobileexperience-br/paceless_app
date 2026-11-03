import { useRef } from 'react';
import { useRouter } from 'expo-router';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';
import { useDialog } from '@/hooks/useDialog';
import { useFinishWorkout } from '@/hooks/useFinishWorkout';

interface WorkoutFinish {
  finishing: boolean;
  finished: boolean;
  saving: boolean;
  requestFinish: () => void;
}

interface StopControls {
  running: boolean;
  resume: () => void;
}

export function useWorkoutFinish(
  options: Parameters<typeof useFinishWorkout>[0] & StopControls,
): WorkoutFinish {
  const { running, resume, ...finishOptions } = options;
  const router = useRouter();
  const { alert } = useDialog();
  const { confirmStop } = useWorkoutDialogs();
  const { finishing, finished, saving, finish } = useFinishWorkout(finishOptions);
  const confirmingRef = useRef<boolean>(false);

  const showFinishError = async (): Promise<void> => {
    await alert({
      title: 'Não foi possível finalizar',
      message: 'Não conseguimos encerrar o treino agora. Tente finalizar de novo.',
      tone: 'dark',
    });
  };

  const finishWorkout = (): void => {
    finish()
      .then(async (outcome) => {
        if (outcome === 'error') {
          await showFinishError();
          return;
        }
        if (outcome !== 'tooShort') return;
        await alert({
          title: 'Treino muito curto',
          message: 'Treinos com menos de 10 segundos não são salvos.',
          tone: 'dark',
        });
        router.back();
      })
      .catch(showFinishError);
  };

  const requestFinish = (): void => {
    if (finishing || confirmingRef.current) return;
    confirmingRef.current = true;
    const wasRunning = running;
    if (wasRunning) finishOptions.pause();
    void confirmStop(finishWorkout, () => {
      if (wasRunning) resume();
    }).then(() => {
      confirmingRef.current = false;
    });
  };

  return { finishing, finished, saving, requestFinish };
}
