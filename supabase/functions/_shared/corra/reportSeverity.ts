export const reportReasons = ['harassment', 'violence', 'spam', 'fake', 'minor', 'other'] as const;

export type ReportReason = (typeof reportReasons)[number];
export type ReportSeverity = 'high' | 'normal';

const highReasons: ReadonlySet<ReportReason> = new Set<ReportReason>(['harassment', 'violence', 'minor']);

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === 'string' && reportReasons.some((reason) => reason === value);
}

export function severityOf(reason: ReportReason): ReportSeverity {
  return highReasons.has(reason) ? 'high' : 'normal';
}

export function reviewDueAt(now: Date): Date {
  return new Date(now.getTime() + 24 * 3_600_000);
}
