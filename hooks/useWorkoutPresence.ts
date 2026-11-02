import { useEffect } from 'react';
import { setWorkoutOpen } from '@/lib/workoutPresence';

export function useWorkoutPresence(): void {
  useEffect(() => {
    setWorkoutOpen(true);
    return (): void => {
      setWorkoutOpen(false);
    };
  }, []);
}
