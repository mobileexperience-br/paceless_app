export const STAGGER_MAX_ITEMS = 8;

export function staggerDelay(index: number, step: number): number {
  return Math.min(Math.max(0, index), STAGGER_MAX_ITEMS) * step;
}
