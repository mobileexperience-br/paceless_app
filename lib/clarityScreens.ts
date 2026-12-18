const exactScreens: Readonly<Record<string, string>> = {
  '/welcome': 'BoasVindas',
  '/login': 'Login',
  '/signup': 'Cadastro',
  '/forgot-password': 'EsqueciSenha',
  '/new-password': 'NovaSenha',
  '/verify-email': 'VerificarEmail',
  '/onboarding': 'Onboarding',
  '/onboarding/plan-ready': 'PlanoPronto',
  '/plan-paywall': 'Paywall',
  '/': 'Inicio',
  '/plan': 'Plano',
  '/plan/settings': 'PlanoAjustes',
  '/activities': 'Atividades',
  '/strength': 'Forca',
  '/nutrition': 'Nutricao',
  '/activities/achievements': 'Conquistas',
  '/notifications': 'Notificacoes',
  '/profile': 'Perfil',
  '/legal/terms': 'Termos',
  '/legal/privacy': 'PoliticaPrivacidade',
  '/auth/callback': 'AuthCallback',
  '/watches': 'Relogios',
};

const profileScreens: Readonly<Record<string, string>> = {
  account: 'MinhaConta',
  preferences: 'Preferencias',
  devices: 'Dispositivos',
  watches: 'Relogios',
  'heart-rate': 'FrequenciaCardiaca',
  'heart-rate-strap': 'CintaCardiaca',
  'health-consent': 'ConsentimentoSaude',
  'privacy-settings': 'Privacidade',
  privacy: 'PoliticaPrivacidade',
  terms: 'Termos',
  help: 'Ajuda',
  faq: 'Faq',
  notifications: 'Notificacoes',
};

const PAUSED_SCREEN_NAMES: readonly string[] = [
  'Login',
  'Cadastro',
  'EsqueciSenha',
  'NovaSenha',
  'VerificarEmail',
  'AuthCallback',
  'MinhaConta',
  'Perfil',
  'Preferencias',
  'FrequenciaCardiaca',
  'CintaCardiaca',
  'ConsentimentoSaude',
  'Dispositivos',
  'Relogios',
  'Treino',
  'CorridaLivre',
  'ResumoTreino',
];

export const PAUSED_SCREENS: ReadonlySet<string> = new Set(PAUSED_SCREEN_NAMES);

export function isPausedScreen(name: string): boolean {
  return PAUSED_SCREENS.has(name);
}

export function clarityScreenName(pathname: string, params: { session?: string | undefined }): string {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/workout/summary') return 'ResumoTreino';
  if (path.startsWith('/workout/')) return params.session ? 'Treino' : 'CorridaLivre';
  if (path.startsWith('/plan/week/')) return 'PlanoSemana';
  if (path.startsWith('/plan/session/')) return 'PlanoSessao';
  if (path.startsWith('/profile/')) {
    const section = path.slice('/profile/'.length);
    return profileScreens[section] ?? 'Outra';
  }
  return exactScreens[path] ?? 'Outra';
}
