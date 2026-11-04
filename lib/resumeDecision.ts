import { resumeOwnership } from '@/lib/resumeOwnership';

export type ResumeDecision =
  | { action: 'discard' }
  | { action: 'expire' }
  | { action: 'offer'; ownershipUnknown: boolean };

export function decideResume(
  sessionUserId: string,
  currentUser: string | null,
  lastActivityAt: number,
  now: number,
  maxIdleMs: number,
): ResumeDecision {
  const ownership = resumeOwnership(sessionUserId, currentUser);
  if (ownership === 'discard') return { action: 'discard' };
  if (ownership === 'defer') return { action: 'offer', ownershipUnknown: true };
  if (now - lastActivityAt > maxIdleMs) return { action: 'expire' };
  return { action: 'offer', ownershipUnknown: false };
}
