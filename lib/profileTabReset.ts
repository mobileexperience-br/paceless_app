let skipNext = false;

export function skipNextProfileRootReset(): void {
  skipNext = true;
}

export function takeProfileRootReset(): boolean {
  const reset = !skipNext;
  skipNext = false;
  return reset;
}
