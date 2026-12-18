import { formatEventDate } from '@/lib/corraFormat';

export interface ShareableMeeting {
  title: string;
  startsAt: Date;
  place: string;
  withName: string | null;
}

export function buildShareText(meeting: ShareableMeeting): string {
  const lines = [
    `Vou correr pelo Paceless: ${meeting.title}.`,
    `Quando: ${formatEventDate(meeting.startsAt)}.`,
    `Onde: ${meeting.place}.`,
  ];
  if (meeting.withName) lines.push(`Com: ${meeting.withName}.`);
  lines.push('Te aviso quando terminar.');
  return lines.join('\n');
}
