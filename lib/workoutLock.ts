export const LOCKED_MESSAGE = 'Tela bloqueada. Segure o cadeado para desbloquear.';

export function guardLocked(locked: boolean, action: () => void, onLocked: () => void): () => void {
  return (): void => {
    if (locked) onLocked();
    else action();
  };
}

export function nextResumeBanner(visible: boolean, running: boolean): boolean {
  return visible && !running;
}
