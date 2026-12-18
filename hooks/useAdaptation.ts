import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchAdaptation, resumePlan, savePainReport, type AdaptationState } from '@/lib/adaptation';
import { localToday } from '@/lib/planDates';

const DISMISSED_KEY = 'paceless.adaptation.dismissed';
const DAY_MS = 24 * 60 * 60 * 1000;

export interface UseAdaptation {
  state: AdaptationState | null;
  dismissed: boolean;
  busy: boolean;
  dismiss: () => void;
  resume: () => Promise<boolean>;
  answerNextDay: (hurts: boolean) => Promise<void>;
  reload: () => Promise<void>;
}

export function useAdaptation(): UseAdaptation {
  const [state, setState] = useState<AdaptationState | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);

  const reload = useCallback(async (): Promise<void> => {
    try {
      const yesterday = localToday(new Date(Date.now() - DAY_MS));
      const [next, stored] = await Promise.all([fetchAdaptation(yesterday), AsyncStorage.getItem(DISMISSED_KEY)]);
      setState(next);
      setDismissedId(stored);
    } catch {
      setState(null);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const dismiss = (): void => {
    const id = state?.adjustment?.id ?? null;
    if (id === null) return;
    setDismissedId(id);
    void AsyncStorage.setItem(DISMISSED_KEY, id);
  };

  const resume = async (): Promise<boolean> => {
    setBusy(true);
    try {
      await resumePlan(localToday());
      await reload();
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  };

  const answerNextDay = async (hurts: boolean): Promise<void> => {
    const sessionId = state?.nextDaySessionId ?? null;
    if (sessionId === null) return;
    setBusy(true);
    await savePainReport({
      sessionId,
      activityId: null,
      painLevel: hurts ? 4 : 0,
      alteredGait: false,
      stopped: false,
      nextDay: true,
    });
    setBusy(false);
    await reload();
  };

  const dismissed = state?.adjustment === null || state?.adjustment?.id === dismissedId;
  return { state, dismissed, busy, dismiss, resume, answerNextDay, reload };
}
