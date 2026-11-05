export function cachedFieldLabel(loading: boolean, offline: boolean): string {
  if (loading) return 'Carregando...';
  return offline ? 'Indisponível offline' : 'Indisponível no momento';
}
