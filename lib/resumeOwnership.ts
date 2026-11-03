export type ResumeOwnership = 'keep' | 'discard' | 'defer';

export function resumeOwnership(sessionUserId: string, currentUser: string | null): ResumeOwnership {
  if (currentUser === null) return 'defer';
  return currentUser === sessionUserId ? 'keep' : 'discard';
}
