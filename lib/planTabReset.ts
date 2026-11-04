let pending = false;

export function requestPlanRootReset(): void {
  pending = true;
}

export function takePlanRootReset(): boolean {
  const value = pending;
  pending = false;
  return value;
}
