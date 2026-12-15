import { Platform } from 'react-native';
import * as Clarity from '@microsoft/react-native-clarity';

let started = false;

export function clarityProjectId(): string | null {
  const value = process.env.EXPO_PUBLIC_CLARITY_PROJECT_ID?.trim() ?? '';
  return value === '' ? null : value;
}

function run(call: () => unknown): void {
  if (!started) return;
  try {
    const result = call();
    if (result instanceof Promise) {
      void result.catch(() => undefined);
    }
  } catch {
    return;
  }
}

export function startClarity(): void {
  if (started || Platform.OS === 'web') return;
  const projectId = clarityProjectId();
  if (projectId === null) return;
  try {
    Clarity.initialize(projectId);
    started = true;
    run(() => Clarity.consent(false, true));
  } catch {
    started = false;
  }
}

export function stopClarity(): void {
  run(() => Clarity.pause());
}

export function identifyClarity(userId: string): void {
  run(() => Clarity.setCustomUserId(userId));
}

export function resetClarityUser(): void {
  run(() => {
    Clarity.startNewSession(() => undefined);
  });
}

export function setClarityScreen(name: string): void {
  run(() => Clarity.setCurrentScreenName(name));
}

export function pauseClarity(): void {
  run(() => Clarity.pause());
}

export function resumeClarity(): void {
  run(() => Clarity.resume());
}
