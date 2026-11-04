import type { ReminderPermission } from '@/types/notifications';

export function toReminderPermission(status: string, canAskAgain: boolean): ReminderPermission {
  if (status === 'granted') return 'granted';
  if (status === 'denied' && !canAskAgain) return 'denied';
  return 'undetermined';
}

export function isReminderActive(saved: boolean, permission: ReminderPermission): boolean {
  return saved && permission === 'granted';
}
