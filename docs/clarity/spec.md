# Spec: Microsoft Clarity (opt-in) — branch `feat/clarity`

## Restrições
- Trabalhar só em `feat/clarity`. Sem merge na main, sem push, sem OTA (lib nativa muda o fingerprint do runtime; exige novo build EAS).
- Única lib nova: `@microsoft/react-native-clarity` (v4.9.x) via `npx expo install @microsoft/react-native-clarity`. Peer `react-native-svg >=14` já atendido (15.16.0).
- `android/` existe no disco mas é ignorado pelo git; `ios/` não existe. Não commitar nenhum dos dois.
- Sem comentários em TS, sem `any`, tokens do tema, ícones lucide, arquivos ≤200 linhas, texto de UI em PT-BR.

## Fatos do pacote (lidos do tarball 4.9.2)
- **Não tem config plugin** (`app.plugin.js` ausente). Autolinking basta; não mexer em `app.json` plugins.
- Não roda no Expo Go; as funções retornam `false` quando o módulo nativo não existe (`isClarityUnavailable`). Na web não tem suporte: proteger com `Platform.OS !== 'web'`.
- API (namespace `import * as Clarity from '@microsoft/react-native-clarity'`):
  - `initialize(projectId: string, config?: { logLevel?: LogLevel })` — síncrona, assíncrona por dentro.
  - `setCustomUserId(id: string): Promise<boolean>` (1..255 chars).
  - `setCurrentScreenName(name: string | null): Promise<boolean>` — nome global, cada troca abre uma nova "page".
  - `pause(): Promise<boolean>`, `resume(): Promise<boolean>`, `isPaused()`.
  - `consent(adsStorage: boolean, analyticsStorage: boolean): Promise<boolean>`.
  - `startNewSession(cb)`, `setCustomTag`, `sendCustomEvent` (não usar agora).
- **O SDK RN não tem mascaramento por view** (sem componente `ClarityMask`, sem prop). Mascaramento só por: (a) modo de masking do projeto no dashboard Clarity, (b) campos `secureTextEntry`, que o SDK nativo mascara sozinho, (c) `pause()`/`resume()` no código. A spec usa (a) + (c).
- Não existe "limpar user id". No logout: `setCustomUserId` não é chamado de novo e chamamos `startNewSession` para a sessão nova não herdar o id (ver "Identificação").

## Variável de ambiente
- `.env`: adicionar `EXPO_PUBLIC_CLARITY_PROJECT_ID=zmx8rmad1w`.
- `eas.json`: adicionar `"env": { "EXPO_PUBLIC_CLARITY_PROJECT_ID": "zmx8rmad1w" }` em `development`, `preview` e `production` (`development-simulator` e `testflight` herdam por `extends`).
- Atualizar a lista de env no `CLAUDE.md` **só com aprovação** (reportar, não editar).
- Init só se a variável for string não vazia **e** o consentimento for `granted`.

## Arquivos

### Novos (lógica pura, testável no node, sem import de RN)
1. `lib/clarityConsent.ts`
   - `export type ClarityConsentStatus = 'unknown' | 'granted' | 'declined';`
   - `export interface ClarityConsentState { status: ClarityConsentStatus; decidedAt: number | null; promptCount: number; }`
   - `export const CLARITY_CONSENT_KEY = 'paceless:clarity-consent';`
   - `export const REPROMPT_DELAY_MS = 7 * 24 * 60 * 60 * 1000;`
   - `export const MAX_PROMPTS = 3;`
   - `export const defaultConsent: ClarityConsentState = { status: 'unknown', decidedAt: null, promptCount: 0 };`
   - `export function parseConsent(raw: unknown): ClarityConsentState` (valida forma, cai no default).
   - `export function shouldPrompt(state, now: number): boolean`
     - `granted` → false.
     - `unknown` → true.
     - `declined` → `promptCount < MAX_PROMPTS && decidedAt !== null && now - decidedAt >= REPROMPT_DELAY_MS`.
   - `export function decide(state, accepted: boolean, now: number): ClarityConsentState` → status, `decidedAt: now`, `promptCount: state.promptCount + 1`.
   - `export function setFromSettings(state, enabled: boolean, now: number): ClarityConsentState` → toggle do Perfil; não incrementa `promptCount`. Desligar no toggle vira `declined` com `promptCount = MAX_PROMPTS` (escolha explícita: nunca mais perguntar sozinho).
2. `lib/clarityScreens.ts`
   - `export function clarityScreenName(pathname: string, params: { session?: string }): string` — mapa estável:
     | pathname | nome |
     |---|---|
     | `/welcome` | `BoasVindas` |
     | `/login` `/signup` `/forgot-password` `/new-password` `/verify-email` | `Login` `Cadastro` `EsqueciSenha` `NovaSenha` `VerificarEmail` |
     | `/onboarding` `/onboarding/plan-ready` | `Onboarding` `PlanoPronto` |
     | `/plan-paywall` | `Paywall` |
     | `/` | `Inicio` |
     | `/plan` `/plan/settings` `/plan/week/*` `/plan/session/*` | `Plano` `PlanoAjustes` `PlanoSemana` `PlanoSessao` |
     | `/activities` | `Atividades` |
     | `/workout/*` com `session` | `Treino` ; sem `session` | `CorridaLivre` |
     | `/workout/summary` | `ResumoTreino` |
     | `/strength` `/nutrition` `/achievements` `/notifications` | `Forca` `Nutricao` `Conquistas` `Notificacoes` |
     | `/profile` | `Perfil` ; subtelas `/profile/<x>` (account, preferences, devices, watches, heart-rate, heart-rate-strap, health-consent, privacy-settings, privacy, terms, help, faq) → `MinhaConta`, `Preferencias`, `Dispositivos`, `Relogios`, `FrequenciaCardiaca`, `CintaCardiaca`, `ConsentimentoSaude`, `Privacidade`, `PoliticaPrivacidade`, `Termos`, `Ajuda`, `Faq` |
     | `/legal/terms` `/legal/privacy` `/auth/callback` `/watches` | `Termos` `PoliticaPrivacidade` `AuthCallback` `Relogios` |
     | qualquer outro | `Outra` (nunca o pathname cru: pode ter ids) |
     - Ordem: `/workout/summary` antes de `/workout/*`. Ids dinâmicos nunca entram no nome.
   - `export const PAUSED_SCREENS: ReadonlySet<string>` = `Login, Cadastro, EsqueciSenha, NovaSenha, VerificarEmail, AuthCallback, MinhaConta, FrequenciaCardiaca, CintaCardiaca, ConsentimentoSaude, Dispositivos, Relogios`.
   - `export function isPausedScreen(name: string): boolean`.
3. `lib/clarity.ts` (wrapper; único arquivo que importa o pacote)
   - `clarityProjectId(): string | null` lê `process.env.EXPO_PUBLIC_CLARITY_PROJECT_ID`.
   - `startClarity(): void` — idempotente (flag de módulo), no-op na web ou sem id; `Clarity.initialize(id)` e `Clarity.consent(false, true)`.
   - `stopClarity(): void` → `pause()` (SDK não tem "desinicializar"; ao revogar, pausa já e, a partir do próximo cold start, nem inicializa).
   - `identifyClarity(userId: string)`, `resetClarityUser()` (`startNewSession(() => undefined)`), `setClarityScreen(name)`, `pauseClarity()`, `resumeClarity()`.
   - Toda chamada: só se iniciado; `try/catch` síncrono **e** `.catch(() => undefined)` nas promises.
4. `lib/clarityConsentStorage.ts` — `loadClarityConsent()` / `saveClarityConsent(state)` com AsyncStorage, padrão de `lib/preferencesStorage.ts` (try/catch, default em erro).
5. `providers/ClarityProvider.tsx` — contexto `{ consent: ClarityConsentState; loaded: boolean; accept(); decline(); setEnabled(v: boolean) }`. No load: se `granted` → `startClarity()`. Em `accept`/`setEnabled(true)` → salva + `startClarity()` + `resumeClarity()`. Em `decline`/`setEnabled(false)` → salva + `stopClarity()`.
6. `hooks/useClarityConsent.ts` — `useContext` com erro fora do provider (padrão de `useSession`).
7. `components/ClarityTracker.tsx` (render `null`):
   - `usePathname()` + `useGlobalSearchParams<{ session?: string }>()` → `clarityScreenName` → `setClarityScreen(name)`; se `isPausedScreen(name)` → `pauseClarity()`, senão `resumeClarity()` (só quando consent `granted`).
   - `useSession().user?.id`: quando vira string → `identifyClarity(id)` (UUID do Supabase, nunca email/nome/telefone); quando vai de string para `null` → `resetClarityUser()`.
   - Efeitos dependem de `consent.status` para re-rodar após aceitar.
8. `components/ClarityConsentPrompt.tsx` — usa `useDialog().confirm` (Dialog do app, sem modal novo). Dispara uma vez por montagem quando `loaded && shouldPrompt(consent, Date.now())` **e** o usuário está em `(app)` com onboarding concluído e fora de `/workout/*` (não interromper treino nem onboarding/paywall). Atraso de ~3 s após entrar em `Inicio`. Resultado → `accept()`/`decline()`.
9. `app/(app)/(tabs)/profile/privacy-settings.tsx` — tela "Privacidade" (ScreenHeader + Card + ListRow com `Switch` do RN estilizado com `colors.primary`/tokens; ícone lucide `ShieldCheck` no cabeçalho do card) + link para a política (`/profile/privacy`).

### Alterados
- `app/_layout.tsx`: envolver com `<ClarityProvider>` dentro de `SessionProvider`/`DialogProvider`; renderizar `<ClarityTracker />` e `<ClarityConsentPrompt />` ao lado de `<PurchasesSync />`.
- `app/(app)/(tabs)/profile/index.tsx`: item `{ label: 'Privacidade', href: '/profile/privacy-settings' }` no `menu`, depois de "Preferências".
- `app/(app)/(tabs)/profile/_layout.tsx`: registrar a rota se o layout listar telas explicitamente.
- `components/legal/PrivacyContent.tsx`: acrescentar um parágrafo sobre Clarity (ver copy). Revisar com Pedro antes de publicar (texto legal).
- `app.json` → `ios.privacyManifests.NSPrivacyCollectedDataTypes`: adicionar `NSPrivacyCollectedDataTypeProductInteraction` (Linked: true, Tracking: false, Purposes: `NSPrivacyCollectedDataTypePurposeAnalytics`). `NSPrivacyTracking` continua `false` (sem ads; `consent(false, true)`). Isso muda o fingerprint: tudo bem, o build já é novo.
- `.env`, `eas.json`, `package.json`/lock (via expo install).

## Copy PT-BR
**Diálogo (1ª vez):**
- Título: `Ajude a melhorar o Paceless`
- Mensagem: `Podemos registrar, de forma anônima, como você navega pelo app (toques e telas visitadas) usando o Microsoft Clarity. Isso nos mostra onde o app confunde ou trava para corrigirmos mais rápido. Senhas, dados de saúde, localização e dados da conta ficam ocultos. Você pode mudar isso quando quiser em Perfil > Privacidade.`
- Confirmar: `Permitir` · Cancelar: `Agora não`

**Diálogo (re-pedido, após recusa):**
- Título: `Podemos contar com sua ajuda?`
- Mensagem: `Da última vez você preferiu não compartilhar. Os registros de uso anônimos são a forma mais direta de descobrirmos o que melhorar no Paceless. Nada de senhas, saúde, localização ou dados da conta. Você decide e pode mudar em Perfil > Privacidade.`
- Confirmar: `Permitir` · Cancelar: `Não, obrigado`

**Tela Privacidade:**
- Título: `Privacidade`
- Linha do switch: `Compartilhar dados de uso`
- Descrição: `Registra de forma anônima como você usa o app (telas e toques) com o Microsoft Clarity, para encontrarmos e corrigirmos problemas. Senhas, dados de saúde, localização, foto e dados da conta não são registrados.`
- Estado: `Ativado` / `Desativado`
- Link: `Ler política de privacidade`

**Parágrafo na política:** `Análise de uso (opcional): com sua permissão, usamos o Microsoft Clarity para registrar interações com o app (telas e toques) e identificar problemas de usabilidade. O registro fica vinculado apenas a um identificador interno, sem nome, e-mail ou telefone. Telas com dados sensíveis não são gravadas. Você pode desativar em Perfil > Privacidade.`

## Cadência de re-pedido
- `unknown` → pergunta (no máx. 1 vez por abertura do app, só no Inicio).
- Recusou → espera 7 dias, pergunta de novo; no máximo 3 pedidos no total (1º + 2 re-pedidos). Depois disso, só pelo toggle.
- Aceitou → nunca mais pergunta.
- Desligou pelo toggle → nunca mais pergunta sozinho.
- Consentimento é por dispositivo (AsyncStorage), não por conta; **não** apagar em `clearSignedOutData` (é preferência do aparelho, como tema).

## Mascaramento
**No código (`pause()` enquanto a tela estiver ativa):** Login, Cadastro, EsqueciSenha, NovaSenha, VerificarEmail, AuthCallback (email/senha); MinhaConta (foto, nome, CPF, dados pessoais, **exclusão de conta**); Perfil (foto); Preferencias (FC máxima); Treino, CorridaLivre, ResumoTreino (mapa, GPS, FC ao vivo); FrequenciaCardiaca, CintaCardiaca, ConsentimentoSaude (saúde/zonas/Health Connect/Apple Health); Dispositivos, Relogios (contas de saúde conectadas).

**No dashboard do Clarity (projeto zmx8rmad1w, manual, fora do código):** Settings > Masking > **Strict** (mascara todo texto e imagens por padrão). Isso cobre o Inicio (avatar) e qualquer texto não previsto. Responsável: dono do projeto Clarity. Não é console de loja.

**Mapa/rota GPS:** o app não tem componente de mapa hoje (sem `react-native-maps`). Se um mapa entrar no futuro, a tela que o exibe vai para `PAUSED_SCREENS`.

**Decisão desta revisão:** Treino, CorridaLivre e ResumoTreino entram em `PAUSED_SCREENS` (mapa, rota GPS, FC ao vivo e zonas). Perfil (foto de perfil) e Preferencias (FC máxima) também são pausadas. Inicio continua gravando com o modo Strict, porque é a tela de maior volume e tem avatar; se a foto no Inicio precisar de garantia em código, pausar também. Trade-off: perde-se a telemetria desses fluxos.

## Testes (node test runner, `lib/**/*.test.ts`, descrições em PT sem acento como os existentes)
- `lib/clarityConsent.test.ts`
  - `parseConsent`: lixo/null/status inválido → default; objeto válido preservado.
  - `shouldPrompt`: unknown → true; granted → false; declined há 6 dias → false; declined há 7 dias com promptCount 1 → true; promptCount 3 → false; decidedAt null em declined → false.
  - `decide`: aceita → granted, promptCount+1, decidedAt=now; recusa → declined.
  - `setFromSettings`: desligar → declined + promptCount=MAX_PROMPTS; ligar → granted.
- `lib/clarityScreens.test.ts`
  - `/` → Inicio; `/workout/atual` com session → Treino; sem → CorridaLivre; `/workout/summary` → ResumoTreino; `/plan/session/abc-123` → PlanoSessao (sem id); `/profile/account` → MinhaConta; rota desconhecida → Outra.
  - `isPausedScreen`: MinhaConta/Login/FrequenciaCardiaca → true; Inicio/Treino → false.
- `lib/clarity.ts` não é testado no node (importa módulo nativo). Por isso a lógica fica nos dois arquivos puros.

## Verificação
1. `npx tsc --noEmit`, `npm run lint` (0 warnings), `npm test` verdes.
2. Arquivos novos/alterados ≤200 linhas (`wc -l`).
3. `git status` sem `ios/` ou `android/`.
4. Teste real exige dev build novo (EAS `development`) no Galaxy A12: com consentimento recusado nenhuma sessão aparece no Clarity; após aceitar aparece sessão com custom user id = UUID; nomes de tela corretos; telas pausadas sem gravação. Isso fica para depois do merge aprovado, não nesta branch.
5. Commit em `feat/clarity` apenas; sem push, sem OTA.

## Decisões fora do pedido (para o usuário)
- Mascaramento por view não existe no SDK RN: uso `pause()` + modo Strict no dashboard (passo manual).
- Teto de 3 pedidos no total, e toggle desligado = nunca mais perguntar.
- `consent(false, true)`: ads negado sempre.
- Consentimento por aparelho, mantido após logout.
- Privacy manifest iOS atualizado; parágrafo novo na política precisa de revisão do Pedro.
- Logout usa `startNewSession` porque não há API para limpar o custom user id.
