import { cancelReminders } from '@/lib/platform/reminders';
import { clearSessionCaches, clearTrackingData } from '@/lib/pendingActivityData';

export async function clearSignedOutData(explicit: boolean): Promise<void> {
  await cancelReminders().catch(() => undefined);
  await clearSessionCaches().catch(() => undefined);
  if (explicit) await clearTrackingData().catch(() => undefined);
}
