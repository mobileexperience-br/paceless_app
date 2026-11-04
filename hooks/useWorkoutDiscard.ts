import { useRef } from 'react';
import { useWorkoutDialogs } from '@/components/workout/workoutDialogs';

export function useWorkoutDiscard(leave: () => void, blocked: boolean): () => void {
  const { confirmDiscard } = useWorkoutDialogs();
  const dialogOpenRef = useRef<boolean>(false);

  return (): void => {
    if (blocked || dialogOpenRef.current) return;
    dialogOpenRef.current = true;
    confirmDiscard(
      () => {
        dialogOpenRef.current = false;
        leave();
      },
      () => {
        dialogOpenRef.current = false;
      },
    );
  };
}
