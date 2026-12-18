import { useEffect, useRef, useCallback } from 'react';
import { router } from 'expo-router';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useSession } from '@/hooks/useSession';
import { syncReminders } from '@/lib/notificationSettings';
import { reminderDaysFor, runSlotsOf } from '@/lib/reminderDays';
import { cancelReminders, useReminderTapRedirect } from '@/lib/platform/reminders';
import { isoDaysFrom } from '@/lib/reminderTime';
import { corraRouteOf } from '@/lib/corraRoute';
import { corraJuntoEnabled } from '@/lib/featureFlags';

export function useReminderSync(): void {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const { plan, loading: planLoading, error: planError } = useActivePlan();
  const runDaysKey = reminderDaysFor(runSlotsOf(plan)).join(',');
  const previousUserId = useRef<string | null>(userId);

  useEffect(() => {
    if (!userId || planLoading || planError !== null) return;
    void syncReminders(userId, isoDaysFrom(runDaysKey === '' ? [] : runDaysKey.split(',').map(Number)));
  }, [userId, planLoading, planError, runDaysKey]);

  useEffect(() => {
    const previous = previousUserId.current;
    previousUserId.current = userId;
    if (previous !== null && userId === null) void cancelReminders();
  }, [userId]);

  const openTarget = useCallback((url: string): void => {
    const corraRoute = corraRouteOf(url, corraJuntoEnabled);
    if (corraRoute) {
      router.push(corraRoute);
      return;
    }
    router.push('/plan');
  }, []);
  useReminderTapRedirect(openTarget);
}
