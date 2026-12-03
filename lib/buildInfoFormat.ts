export const EMPTY = '—';

export function orDash(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === '') return EMPTY;
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  return String(value);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function offsetLabel(date: Date): string {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function formatDateTime(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return EMPTY;
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return `${day} ${time} (${offsetLabel(date)})`;
}

const units: [number, string, string][] = [
  [86400, 'dia', 'dias'],
  [3600, 'hora', 'horas'],
  [60, 'minuto', 'minutos'],
];

export function formatRelative(date: Date | null | undefined, now: Date): string {
  if (!date || Number.isNaN(date.getTime())) return EMPTY;
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  const abs = Math.abs(seconds);
  const unit = units.find(([size]) => abs >= size);
  if (!unit) return seconds >= 0 ? 'agora há pouco' : 'em instantes';
  const count = Math.floor(abs / unit[0]);
  const label = `${count} ${count === 1 ? unit[1] : unit[2]}`;
  return seconds >= 0 ? `há ${label}` : `em ${label}`;
}

export function formatDateWithRelative(date: Date | null | undefined, now: Date): string {
  if (!date || Number.isNaN(date.getTime())) return EMPTY;
  return `${formatDateTime(date)} · ${formatRelative(date, now)}`;
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return EMPTY;
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2).replace('.', ',')} s`;
}

export function truncateId(id: string | null | undefined, keep = 8): string {
  if (!id) return EMPTY;
  return id.length <= keep * 2 ? id : `${id.slice(0, keep)}…${id.slice(-4)}`;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email?.includes('@')) return EMPTY;
  const at = email.indexOf('@');
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}

export function hostOf(url: string | null | undefined): string {
  if (!url) return EMPTY;
  const match = /^[a-z]+:\/\/([^/:?#]+)/i.exec(url);
  return match?.[1] ?? EMPTY;
}
