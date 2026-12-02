function nestedStateOf(route: object): object | undefined {
  const state: unknown = Reflect.get(route, 'state');
  return typeof state === 'object' && state !== null ? state : undefined;
}

export function stackKeyOf(route: object): string | undefined {
  const state = nestedStateOf(route);
  if (state === undefined || !('key' in state)) return undefined;
  return typeof state.key === 'string' ? state.key : undefined;
}

export function canPopStack(route: object): boolean {
  const state = nestedStateOf(route);
  if (state === undefined || stackKeyOf(route) === undefined) return false;
  const index: unknown = Reflect.get(state, 'index');
  return typeof index === 'number' && index > 0;
}
