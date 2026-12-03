import type { StrapViewModel } from './strapView.ts';

export const NO_STRAP_LINE = 'Nenhuma cinta pareada';
export const STALE_HINT = 'Ajuste a cinta no peito.';
export const WATCH_HINT = 'Se a cinta estiver conectada a um relógio, desconecte ou ative o modo aberto.';

export function strapStatusLine(name: string | null, model: StrapViewModel): string {
  if (name === null || model.view === 'none') return NO_STRAP_LINE;
  switch (model.view) {
    case 'connecting':
      return `${name} · Conectando...`;
    case 'connected':
      return model.bpm === null ? `${name} · Conectada` : `${name} · Conectada · ${String(model.bpm)} bpm`;
    case 'stale':
      return `${name} · Conectada · sem leitura`;
    case 'reconnecting':
      return `${name} · Reconectando...`;
    case 'paired':
      return `${name} · Pareada`;
    case 'bluetoothOff':
      return 'Bluetooth desligado';
    case 'unauthorized':
      return 'Sem permissão de Bluetooth';
  }
}

export function pairingRowSubtitle(model: StrapViewModel, hasReading: boolean): string {
  if (!hasReading) return 'Conectando...';
  if (model.view === 'reconnecting') return 'Reconectando...';
  if (model.view === 'paired') return 'Sem conexão. Toque para tentar de novo.';
  if (model.view === 'stale' && model.bpm === null) return 'Sem leitura. Verifique se a cinta está no peito.';
  return model.bpm === null ? 'Conectada' : `${String(model.bpm)} bpm`;
}
