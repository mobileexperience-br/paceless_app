import { useEffect, useRef, useCallback } from 'react';
import { router } from 'expo-router';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import { syncReminders } from '@/lib/notificationSettings';
import { cancelReminders, useReminderTapRedirect } from '@/lib/platform/reminders';

export function useReminderSync(): void {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const { profile, loading: profileLoading } = useProfile();
  const { plan, loading: planLoading, error: planError } = useActivePlan();
  const level = profile?.level ?? null;
  const trainingDaysKey = profile?.training_days.join(',') ?? '';
  const hasActivePlan = plan !== null;
  const previousUserId = useRef<string | null>(userId);

  useEffect(() => {
    if (!userId || profileLoading || planLoading || planError !== null) return;
    const trainingDays = trainingDaysKey === '' ? [] : trainingDaysKey.split(',').map(Number);
    void syncReminders(userId, { level, trainingDays, hasActivePlan });
  }, [userId, profileLoading, planLoading, planError, level, trainingDaysKey, hasActivePlan]);

  useEffect(() => {
    const previous = previousUserId.current;
    previousUserId.current = userId;
    if (previous !== null && userId === null) void cancelReminders();
  }, [userId]);

  const openPlan = useCallback((): void => {
    router.push('/plan');
  }, []);
  useReminderTapRedirect(openPlan);
}
