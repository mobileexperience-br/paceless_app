import { cancelReminders } from '@/lib/platform/reminders';
import { clearSessionCaches } from '@/lib/pendingActivityData';

export async function clearSignedOutData(): Promise<void> {
  await cancelReminders().catch(() => undefined);
  await clearSessionCaches().catch(() => undefined);
}
