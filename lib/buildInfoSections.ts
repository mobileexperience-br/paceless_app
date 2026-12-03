import {
  EMPTY,
  formatDateTime,
  formatDateWithRelative,
  formatDuration,
  hostOf,
  maskEmail,
  orDash,
  truncateId,
} from '@/lib/buildInfoFormat';

export interface InfoRow {
  label: string;
  value: string;
}

export interface InfoSection {
  title: string;
  rows: InfoRow[];
}

export interface BuildInfoInput {
  appName: string | null;
  appVersion: string | null;
  buildNumber: string | null;
  bundleId: string | null;
  sessionId: string | null;
  executionEnvironment: string | null;
  runtimeVersion: string | null;
  channel: string | null;
  updatesEnabled: boolean;
  isEmbeddedLaunch: boolean;
  isEmergencyLaunch: boolean;
  emergencyLaunchReason: string | null;
  updateId: string | null;
  updateCreatedAt: Date | null;
  launchDurationMs: number | null;
  updateMessage: string | null;
  checkAutomatically: string | null;
  os: string;
  osVersion: string | null;
  deviceModel: string | null;
  deviceBrand: string | null;
  screen: string;
  locale: string | null;
  timeZone: string | null;
  supabaseUrl: string | null;
  isHermes: boolean;
  isDev: boolean;
  userId: string | null;
  email: string | null;
}

function row(label: string, value: string | number | boolean | null | undefined): InfoRow {
  return { label, value: orDash(value) };
}

function updateSource(input: BuildInfoInput): string {
  if (input.isDev) return 'Servidor de desenvolvimento (Metro)';
  if (!input.updatesEnabled) return 'Atualizações desativadas';
  return input.isEmbeddedLaunch ? 'Build nativo (embutido)' : 'Atualização OTA';
}

export function buildSections(input: BuildInfoInput, now: Date): InfoSection[] {
  return [
    {
      title: 'Aplicativo',
      rows: [
        row('Nome', input.appName),
        row('Versão', input.appVersion),
        row('Build nativo', input.buildNumber),
        row('Bundle ID', input.bundleId),
        row('Ambiente de execução', input.executionEnvironment),
        row('Sessão do app', truncateId(input.sessionId)),
      ],
    },
    {
      title: 'Versão em execução (OTA)',
      rows: [
        row('Origem do código', updateSource(input)),
        row('Runtime version', input.runtimeVersion),
        row('Canal', input.channel),
        row('Update ID', input.updateId),
        row('Update publicado em', formatDateWithRelative(input.updateCreatedAt, now)),
        row('Mensagem do update', input.updateMessage),
        row('Lançamento embutido', input.isEmbeddedLaunch),
        row('Lançamento de emergência', input.isEmergencyLaunch),
        row('Motivo da emergência', input.emergencyLaunchReason),
        row('Tempo de inicialização', formatDuration(input.launchDurationMs)),
        row('Verificação automática', input.checkAutomatically),
      ],
    },
    {
      title: 'Dispositivo',
      rows: [
        row('Sistema', input.os),
        row('Versão do sistema', input.osVersion),
        row('Modelo', input.deviceModel),
        row('Fabricante', input.deviceBrand),
        row('Tela', input.screen),
        row('Idioma', input.locale),
        row('Fuso horário', input.timeZone),
        row('Data e hora atual', formatDateTime(now)),
      ],
    },
    {
      title: 'Ambiente',
      rows: [
        row('Servidor', hostOf(input.supabaseUrl)),
        row('Motor JS', input.isHermes ? 'Hermes' : 'Outro'),
        row('Modo desenvolvimento', input.isDev),
      ],
    },
    {
      title: 'Sessão',
      rows: [
        row('Usuário', input.userId ? truncateId(input.userId) : 'Não conectado'),
        row('E-mail', maskEmail(input.email)),
      ],
    },
  ];
}

export function sectionsToText(sections: InfoSection[]): string {
  return sections
    .map((section) => {
      const lines = section.rows.map((item) => `${item.label}: ${item.value || EMPTY}`);
      return [`== ${section.title} ==`, ...lines].join('\n');
    })
    .join('\n\n');
}
