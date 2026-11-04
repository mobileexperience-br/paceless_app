const expoPushUrl = 'https://exp.host/--/api/v2/push/send';
const expoTimeoutMs = 10000;

export interface PushContent {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: 'default';
  channelId: 'general';
  priority: 'high';
}

export interface PushTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPushTicket(value: unknown): value is PushTicket {
  if (!isRecord(value)) return false;
  const details = value['details'];
  return (value['status'] === 'ok' || value['status'] === 'error') && (details === undefined || isRecord(details));
}

export function buildMessage(token: string, content: PushContent): PushMessage {
  return {
    to: token,
    title: content.title,
    body: content.body,
    data: content.data ?? {},
    sound: 'default',
    channelId: 'general',
    priority: 'high',
  };
}

export async function sendChunk(group: PushMessage[], expoToken: string): Promise<PushTicket[] | null> {
  try {
    const response = await fetch(expoPushUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${expoToken}`,
      },
      body: JSON.stringify(group),
      signal: AbortSignal.timeout(expoTimeoutMs),
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    const tickets = isRecord(body) ? body['data'] : undefined;
    if (!Array.isArray(tickets) || tickets.length !== group.length || !tickets.every(isPushTicket)) return null;
    return tickets;
  } catch {
    return null;
  }
}
