let activeUserId: string | null = null;
let revision = 0;

export function setActiveProfileUser(userId: string | null): void {
  activeUserId = userId;
}

export function resetActiveProfileUser(): void {
  activeUserId = null;
  revision += 1;
}

export function isActiveProfileUser(userId: string): boolean {
  return activeUserId === userId;
}

export function currentProfileRevision(): number {
  return revision;
}

export function bumpProfileRevision(): void {
  revision += 1;
}

export function isCurrentProfile(userId: string, since: number): boolean {
  return activeUserId === userId && revision === since;
}
