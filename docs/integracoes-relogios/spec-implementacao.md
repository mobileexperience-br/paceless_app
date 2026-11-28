# Spec de implementação: relógios pela nuvem (Garmin, Polar, COROS)

Escrita em 07/11/2026 no branch `feat/watch-integrations`. Base: [README](./README.md), [garmin.md](./garmin.md), [polar.md](./polar.md), [coros.md](./coros.md) e [../relogios.md](../relogios.md). Quando houver conflito, vale esta spec para o escopo da implementação; os detalhes de API continuam nos arquivos de cada marca.

## Objetivo

Pedido do Pedro, com duas situações:

1. **Exportar treino:** o Paceless envia um treino do plano (`user_plan_workouts`) para o relógio.
2. **Importar atividade:** o relógio devolve a atividade feita para o Paceless, como o Strava faz.

Mais uma área no app para entrar com a conta da marca: **Perfil > Relógios conectados**.

Apple Watch continua pelo HealthKit (fase 1, já feita). Esta spec cobre só a nuvem das marcas.

## Escopo mínimo

| Provedor | Importar | Exportar treino | Status |
|---|---|---|---|
| Garmin | Webhook `activities` (resumo JSON) | Training API: criar treino + agendar na data | Implementar. Credenciais pendentes (Starter) |
| Polar | Webhook `EXERCISE` + busca do exercício | **Não existe** na AccessLink | Implementar só importação. Botão "Enviar" fica oculto |
| COROS | Webhook `sportDataList` | `tp/list/push` (schema privado) | Mesma interface, **a confirmar**. Exportar devolve "não suportado" até ter o PDF |

Fora do escopo (fica para depois): download e parse do `.FIT`, amostras por segundo, rota, dados diários (sono, HRV), backfill, reconcile diário da Polar, criptografia AES-GCM própria, fila com pg_cron, sincronização automática de treinos futuros. A atividade importada entra só com o resumo (início, fim, duração, distância, FC média e máxima).

## Premissas e restrições

- Sem biblioteca nova, sem mudar `package.json` nem plugins do `app.json`. O fingerprint Android precisa continuar `c339f4994b2c7d05b771d7958aebe51ee3caaf4d`. O `scheme: "paceless"` já existe.
- OAuth no app com `Linking.openURL` (expo-linking) e retorno por deep link. Nada de `expo-web-browser`.
- Flag `EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED` (padrão desligada). Desligada, a linha "Relógios conectados" não aparece em Perfil e a rota mostra estado vazio.
- No servidor, sem os secrets da marca, toda função responde `503 { "error": "integration_not_configured" }`, e o app mostra "Integração não configurada".
- Segredos e troca de token só em Edge Function. Tokens nunca voltam para o app.
- Migration e Edge Functions só como arquivos. Nada é aplicado no remoto nem deployado.

## Modelo de dados

Migration nova: `supabase/migrations/20261107120000_watch_connections.sql`.

### `watch_connections` (tokens, só service role)

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid pk | |
| `user_id` | uuid not null, fk `auth.users` on delete cascade | |
| `provider` | text check in (`garmin`, `polar`, `coros`) | |
| `external_user_id` | text not null | Garmin `userId`, Polar `x_user_id`, COROS `openId` |
| `access_token` | text not null | |
| `refresh_token` | text | Polar não tem |
| `access_expires_at` | timestamptz | |
| `status` | text check in (`active`, `reconnect_required`) default `active` | |
| `last_sync_at` | timestamptz | Última atividade recebida |
| `connected_at` | timestamptz default now() | |
| | | `unique (user_id, provider)`, `unique (provider, external_user_id)` |

- RLS ligado e **nenhuma policy**. `revoke all on watch_connections from anon, authenticated`.
- Tokens criptografados com AES-GCM na Edge Function (`WATCH_TOKEN_KEY`), em tabela inacessível ao client.
- O app lê o status pela função `public.my_watch_connections()` (`security definer`, `set search_path = ''`), que devolve só `provider, status, last_sync_at, connected_at` do `auth.uid()`. `grant execute` só para `authenticated`.

### `watch_oauth_states` (só service role)

`state text pk`, `user_id uuid`, `provider text`, `code_verifier text` (Garmin PKCE), `expires_at timestamptz` (agora + 10 min). RLS sem policies. O callback apaga a linha ao consumir (uso único).

### `watch_workout_exports` (só service role)

`id`, `user_id`, `user_plan_workout_id` fk on delete cascade, `provider`, `external_workout_id`, `external_schedule_id`, `sent_at`. `unique (user_plan_workout_id, provider)`. Serve para reenviar com PUT/DELETE em vez de duplicar. RLS sem policies. O app sabe se já enviou pelo retorno da função `watch-send-workout`.

### `activities`

- Ampliar o check de `source` para `('paceless', 'healthkit', 'health_connect', 'garmin', 'polar', 'coros')`. Recriar a constraint com `drop constraint if exists` + `add constraint ... not valid` + `validate`, no padrão das migrations de 04/11.
- Usa o unique existente `(user_id, source, external_id)`. Inserts vêm do service role.

### Exclusão de conta

`watch_connections`, `watch_oauth_states` e `watch_workout_exports` caem por `on delete cascade`. A Edge Function `delete-account` precisa chamar o desconectar de cada provedor antes de apagar o usuário (Garmin exige `DELETE /user/registration`). Isso entra nesta fase.

## Edge Functions

Código compartilhado em `supabase/functions/_shared/watch/`. Cada provedor implementa a mesma interface:

```ts
interface WatchProvider {
  id: 'garmin' | 'polar' | 'coros';
  isConfigured(): boolean;
  authorizeUrl(state: string, codeChallenge: string | null): string;
  exchangeCode(code: string, verifier: string | null): Promise<TokenSet>;
  fetchUserId(tokens: TokenSet): Promise<string>;
  parseWebhook(req: Request, body: string): Promise<WebhookResult>;
  revoke(connection: Connection): Promise<void>;
  sendWorkout: ((connection: Connection, workout: PlannedWorkout) => Promise<ExportResult>) | null;
}
```

`sendWorkout: null` significa "não suportado" (Polar; COROS até confirmar).

| Função | JWT | Papel |
|---|---|---|
| `watch-oauth-start` | sim | Body `{ provider }`. Valida configuração, cria `state` (e PKCE na Garmin), grava em `watch_oauth_states`, devolve `{ url }` |
| `watch-oauth-callback` | **não** | `?provider=&code=&state=`. Consome o state, troca o code, busca o id externo (Polar: `POST /v3/users` com `member-id`), faz upsert em `watch_connections`, responde 302 para `paceless://watches?provider=X&status=ok` (ou `status=error&reason=...`). Fallback: HTML com link "Voltar ao Paceless" |
| `watch-webhook` | **não** | `?provider=`. Autentica, normaliza, grava em `activities`, responde 200 rápido |
| `watch-send-workout` | sim | Body `{ userPlanWorkoutId, provider }`. Lê o treino do próprio usuário, converte e envia. Grava em `watch_workout_exports` |
| `watch-disconnect` | sim | Body `{ provider }`. Revoga na marca (melhor esforço) e apaga a linha de `watch_connections`. Opção `deleteImported` apaga as `activities` daquela `source` |

Uma função por papel, com o provedor como parâmetro, em vez de uma por marca: menos deploy e o mesmo esqueleto serve para as três.

`supabase/config.toml` não existe neste repositório. O deploy das duas funções públicas precisa de `--no-verify-jwt` (registrado em "Pendências").

### Secrets (ausentes hoje)

- Comum: `WATCH_CALLBACK_URL` (URL pública de `watch-oauth-callback`).
- Garmin: `GARMIN_CLIENT_ID`, `GARMIN_CLIENT_SECRET`, `GARMIN_WEBHOOK_TOKEN`. Todas as marcas: `WATCH_CALLBACK_URL` e `WATCH_TOKEN_KEY`. Passo a passo em `garmin-configuracao.md`.
- Polar: `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET`, `POLAR_WEBHOOK_SECRET`.
- COROS: `COROS_CLIENT_ID`, `COROS_CLIENT_SECRET`, `COROS_API_BASE`.

`isConfigured()` exige todos os secrets do provedor.

### Autenticação do webhook

- **Garmin:** token secreto na query (`&token=`), comparado com `_shared/timingSafeEqual.ts`. O header `garmin-client-id` é só filtro. Nunca logar `req.url`.
- **Polar:** `Polar-Webhook-Signature` = HMAC-SHA256 hex do corpo cru com `POLAR_WEBHOOK_SECRET`. Evento `PING` responde 200 sem processar.
- **COROS:** headers `client` e `secret` comparados em tempo constante. Resposta `{"message":"ok","result":"0000"}`.

### Tokens

- **Garmin:** access 24 h, refresh cerca de 90 dias, cada refresh devolve um refresh token novo. Renovar antes de usar quando faltar menos de 600 s. `invalid_grant` vira `status = 'reconnect_required'`.
- **Polar:** sem refresh. Qualquer 401 vira `reconnect_required`.
- **COROS:** refresh estende o token atual (**a confirmar**).

## Importar atividade (webhook para `activities`)

Normalização comum (`_shared/watch/activityRow.ts`), com as mesmas regras de validação de `lib/healthImport.ts` (FC entre 20 e 250, duração até 24 h, distância até 1.000 km, velocidade até 12 m/s, início depois de 2000):

| Campo | Garmin (`activities`) | Polar (`GET /v3/exercises/{id}`) | COROS (`sportDataList`) |
|---|---|---|---|
| `external_id` | `activityId` | `id` | `labelId` |
| `started_at` | `startTimeInSeconds` | `start-time` + `start-time-utc-offset` | `startTime` (epoch s) |
| `duration_seconds` | `durationInSeconds` | `duration` (ISO 8601) | `duration` |
| `ended_at` | início + duração | início + duração | `endTime` |
| `distance_meters` | `distanceInMeters` | `distance` | `distance` |
| `avg_heart_rate` / `max_heart_rate` | `averageHeartRate...` / `maxHeartRate...` | `heart-rate.average` / `.maximum` | null (só no FIT) |
| `type` | `activityType` RUNNING/TRAIL/TREADMILL = `run`, WALKING = `walk` | `sport` RUNNING = `run`, WALKING = `walk` | mode 8, 15, 20 = `run`; 31 = `walk` |
| `source_name` | `deviceName` | `device` | null |

Outros esportes são ignorados (200 sem gravar). `avg_pace_seconds_per_km` via a mesma regra de `storablePace`. `route`, `splits` e `user_plan_workout_id` ficam null.

O webhook acha o usuário por `(provider, external_user_id)`. Usuário desconhecido: responde 200 e descarta. Polar: o payload só traz `url`; a função busca o exercício com o Bearer do usuário. Garmin `deregistrations`: apaga a conexão. Insert com `on conflict (user_id, source, external_id) do nothing` (reentregas são normais). Atualiza `last_sync_at`.

O limite free vs premium de atividades continua imposto no banco. Se o insert falhar por cota, a função descarta e responde 200 para a marca não reenviar.

### Dedupe contra Health Connect e HealthKit

O mesmo treino do relógio pode chegar duas vezes: pela nuvem e pelo celular. Regra: **a primeira que chegar fica**.

- **Servidor:** antes do insert, buscar `activities` do usuário com `source <> provider` entre `started_at - 1 dia` e `ended_at + 1 dia` e aplicar a regra de `lib/healthDedupe.ts` (sobreposição de pelo menos 50% da menor). Se sobrepõe, não grava. A função `overlaps` é copiada para `_shared/watch/overlap.ts` (o Deno não importa de `lib/`).
- **Client:** `lib/healthImport.ts` já filtra contra as atividades do próprio Paceless. Ampliar a consulta de "atividades próprias" para incluir `source in ('garmin', 'polar', 'coros')`, para o Health Connect não duplicar o que veio da nuvem.
- Treino do Paceless gravado no Health Connect e depois reenviado pelo Garmin Connect não ocorre: a Garmin só manda o que o relógio gravou.

## Exportar treino (`watch-send-workout`)

1. Lê `user_plan_workouts` + `plan_workouts` do usuário (via service role, filtrando por `user_id` do JWT). Só `kind = 'run'` e `status = 'planned'` com `scheduled_date >= hoje`.
2. Converte para o formato da marca. Garmin V2: `sport: RUNNING`, um segmento com aquecimento, bloco principal (duração `target_duration_minutes` ou distância `target_distance_meters`, alvo por zona de FC `zone` quando existir) e desaquecimento. Quando houver os passos estruturados de `_shared/plan/steps.ts`, usá-los. `workoutProvider = "Paceless"`, `workoutSourceId` até 20 caracteres.
3. Garmin: `POST /workoutportal/workout/v2` e `POST /training-api/schedule/` com `scheduled_date`. Se já existir linha em `watch_workout_exports`, `DELETE` do treino antigo e cria de novo (mais simples que PUT, que exige GET antes).
4. 412 da Garmin = permissão `WORKOUT_IMPORT` não liberada: responde `{ error: "permission_missing" }`.
5. Resposta `{ status: "sent", provider }`. O treino aparece no relógio na próxima sincronização dele.

Escopo mínimo: envio manual, um treino por vez. Envio automático da semana fica para depois.

## App

### Flag e dados

- `lib/watchIntegrations.ts`: `WATCH_INTEGRATIONS_ENABLED`, lista de provedores e chamadas às Edge Functions com `supabase.functions.invoke`.
- `hooks/useWatchConnections.ts`: lê `my_watch_connections()`, recarrega ao focar a tela e ao receber o deep link.
- `types/watch.ts`: `WatchProvider`, `WatchConnection`, `WatchConnectionStatus`.

### Tela "Relógios conectados"

Rota `app/(app)/(tabs)/profile/watches.tsx`. Entrada em `profile/index.tsx`, logo abaixo de "Dispositivos conectados", só com a flag ligada. Ícones lucide (`Watch`, `Link`, `Unlink`, `Send`, `RefreshCw`). Estilo pelos tokens de `theme/`, seguindo o padrão visual de `profile/devices.tsx`.

Um cartão por provedor (`components/watches/WatchProviderCard.tsx`):

- **Desconectado:** nome da marca, texto curto do que traz, botão "Conectar".
- **Conectado:** "Conectado", última atividade recebida (`last_sync_at`) ou "Nenhuma atividade recebida ainda", botão "Desconectar" com confirmação e opção "Apagar atividades importadas".
- **Reconectar:** "Conexão expirou. Conecte de novo.", botão "Reconectar".
- **Não configurado** (503 do servidor): "Integração não configurada" e botão desativado.
- COROS com o selo "Em breve" enquanto o `sendWorkout` não estiver confirmado; a conexão funciona igual às outras.

Texto fixo no topo: Apple Watch continua por "Dispositivos conectados" (Apple Saúde).

### Enviar treino

Botão "Enviar para o relógio" (`components/watches/SendWorkoutButton.tsx`) na tela da sessão do plano (`app/(app)/(tabs)/plan/session/`), visível só com a flag ligada, com Garmin conectado, e treino de corrida futuro. Mais de um provedor com exportação: mostra a escolha. Estados: enviando, "Enviado ao Garmin. Sincronize o relógio.", erro de permissão com instrução, erro genérico.

### Deep link

1. "Conectar" chama `watch-oauth-start` e abre a URL com `Linking.openURL` (navegador do sistema).
2. A marca redireciona para `watch-oauth-callback`, que responde 302 para `paceless://watches?provider=garmin&status=ok`.
3. O expo-router abre `app/watches.tsx` (rota na raiz, para funcionar em cold start), que lê os parâmetros, mostra o resultado e faz `router.replace('/profile/watches')`. Fora de sessão, manda para o login.
4. Com a tela já aberta, `useWatchConnections` escuta `Linking.addEventListener('url')` e recarrega.
5. Sem `openAuthSessionAsync`, o navegador fica aberto atrás do app. Aceitável no escopo mínimo.

Motivos de erro mapeados para texto PT-BR: `denied` (usuário cancelou), `expired_state`, `polar_consent` (403 no registro: "Aceite os termos no Polar Flow e tente de novo"), `not_configured`, `unknown`.

## Pendências

### De credenciais (Pedro)

- Garmin: aprovação do Starter, Consumer Key e Secret, ativar Activity e Training no portal, cadastrar a URL do webhook com o token. Até 1.000 usuários, sem histórico.
- Polar: criar o client em admin.polaraccesslink.com, cadastrar `redirect_uri`, criar o webhook (`POST /v3/webhooks`) depois do deploy e guardar o `signature_secret_key`, que só aparece uma vez.
- COROS: aprovação da Partner API, hosts de produção e sandbox, URL do webhook.
- Todos: `supabase secrets set` e deploy das funções públicas com `--no-verify-jwt`.

### A confirmar na documentação

- **COROS (documentação privada):** caminho do token (`/oauth2/accesstoken` ou `/oauth2/token`), comportamento do refresh, headers do webhook, códigos de `mode`, schema de `tp/list/push`. Por isso o `sendWorkout` da COROS começa `null`.
- **Garmin:** confirmado na spec OAuth2 PKCE: host do token `connectapi.garmin.com` e credenciais no body. Ainda a confirmar com acesso ao portal: caminho de delete do treino (`training-api/workout/v2/{id}`), formato da resposta do schedule, se o webhook da Activity API traz `deviceName`.
- **Polar:** bytes exatos assinados no HMAC, mapeamento de `sport`, se o 302 para esquema customizado funciona em navegadores Android.
- Deep link pelo navegador do sistema em Android e iOS: testar em aparelho.

### Técnicas, depois do escopo mínimo

- `.FIT` no Storage, rota e amostras de FC em `activity_samples`.
- Reconcile diário da Polar e backfill da COROS (88 dias).
- Inbox com fila e retry, se o processamento inline estourar o tempo da Garmin (cerca de 30 s).
- Envio automático dos treinos da semana e remoção quando o plano mudar.

## Arquivos a criar ou alterar

Criar:

- `supabase/migrations/20261107120000_watch_connections.sql`
- `supabase/functions/_shared/watch/types.ts`
- `supabase/functions/_shared/watch/config.ts`
- `supabase/functions/_shared/watch/registry.ts`
- `supabase/functions/_shared/watch/connections.ts`
- `supabase/functions/_shared/watch/activityRow.ts`
- `supabase/functions/_shared/watch/overlap.ts`
- `supabase/functions/_shared/watch/garmin.ts`
- `supabase/functions/_shared/watch/garminWorkout.ts`
- `supabase/functions/_shared/watch/polar.ts`
- `supabase/functions/_shared/watch/coros.ts`
- `supabase/functions/watch-oauth-start/index.ts`
- `supabase/functions/watch-oauth-callback/index.ts`
- `supabase/functions/watch-webhook/index.ts`
- `supabase/functions/watch-send-workout/index.ts`
- `supabase/functions/watch-disconnect/index.ts`
- `types/watch.ts`
- `lib/watchIntegrations.ts`
- `lib/watchCopy.ts`
- `hooks/useWatchConnections.ts`
- `app/(app)/(tabs)/profile/watches.tsx`
- `app/watches.tsx`
- `components/watches/WatchProviderCard.tsx`
- `components/watches/SendWorkoutButton.tsx`

Alterar:

- `app/(app)/(tabs)/profile/index.tsx` (entrada com a flag)
- `app/(app)/(tabs)/plan/session/` (tela da sessão: botão de envio)
- `lib/healthImport.ts` (dedupe também contra `garmin`, `polar`, `coros`)
- `supabase/functions/delete-account/index.ts` (desconectar relógios antes de apagar)
- `.env.example`, se existir (`EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED=false`)
- `docs/banco-de-dados.md` e `docs/relogios.md` (registrar tabelas e status da fase 3)

## Como verificar

- `npx tsc --noEmit` e `npx eslint .` limpos. Arquivos com até 200 linhas, sem comentários.
- Flag desligada: Perfil igual ao de hoje, e o fingerprint Android continua `c339f4994b2c7d05b771d7958aebe51ee3caaf4d`.
- Flag ligada sem secrets: "Conectar" mostra "Integração não configurada".
- Testes unitários do mapeamento (`activityRow`, `garminWorkout`, `overlap`) com payloads tirados dos documentos de cada marca. Não são dados de exemplo no app.
- Migration revisada localmente (`supabase db reset` ou leitura). Não aplicar no remoto.
