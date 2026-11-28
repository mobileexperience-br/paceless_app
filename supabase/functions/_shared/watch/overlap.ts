export interface Span {
  start: Date;
  end: Date;
}

const MIN_OVERLAP_RATIO = 0.5;

export function overlaps(a: Span, b: Span): boolean {
  const intersection =
    Math.min(a.end.getTime(), b.end.getTime()) - Math.max(a.start.getTime(), b.start.getTime());
  if (intersection <= 0) return false;
  const shorter = Math.min(a.end.getTime() - a.start.getTime(), b.end.getTime() - b.start.getTime());
  return intersection >= shorter * MIN_OVERLAP_RATIO;
}

export function overlapsAny(span: Span, others: Span[]): boolean {
  return others.some((other) => overlaps(span, other));
}
