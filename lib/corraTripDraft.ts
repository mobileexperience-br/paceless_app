const dayMs = 86_400_000;
const maxTripDays = 30;

export function isoFromMasked(masked: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(masked);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year ?? ''}-${month ?? ''}-${day ?? ''}`;
  const parsed = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso ? iso : null;
}

export function tripProblem(startsOn: string | null, endsOn: string | null, today: string): string | null {
  if (!startsOn || !endsOn) return 'Informe datas válidas.';
  if (endsOn < today) return 'A viagem precisa terminar hoje ou depois.';
  if (endsOn < startsOn) return 'A data final precisa ser depois da inicial.';
  const days = (new Date(`${endsOn}T12:00:00Z`).getTime() - new Date(`${startsOn}T12:00:00Z`).getTime()) / dayMs;
  return days > maxTripDays ? 'A viagem pode ter até 30 dias.' : null;
}
