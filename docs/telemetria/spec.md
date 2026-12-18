# Telemetria e trace do app: especificação

Status: implementado na branch `feat/telemetry` (ver seção 12). Nada aplicado em produção.
Migrações e funções são testadas só no Supabase local.

## 1. Objetivo

Depois de uma sessão de teste (ex.: Pedro, testador com cinta), conseguir ver numa linha do
tempo o que aconteceu: eventos e dados de Bluetooth, chamadas ao Supabase (tabela, operação,
filtros sem valores, linhas, erro, latência), telas abertas, toques principais, o estado que a
tela mostrou e erros. Sem lib nova, sem pesar no app, respeitando a LGPD.

## 2. Decisão

Tabela própria `app_traces` no Postgres, alimentada só pela Edge Function `trace-ingest`, em
lotes. No aparelho, fila em memória com cópia no AsyncStorage.

Alternativas descartadas:
- Logs da plataforma Supabase: só lado servidor, retenção curta, sem BLE nem tela. Ficam
  como complemento.
- OpenTelemetry JS: React Native sem suporte oficial; exige lib nova e coletor. Usamos o
  formato (`trace_id`, `span_id`, `parent_span_id`) para facilitar migração futura.
- Sentry/PostHog: lib nova e terceiro recebendo dados; não mostram bytes BLE. Proposta
  futura apenas. Clarity (já existe) cobre replay visual.

Bibliotecas novas: nenhuma. Build nativo: não precisa; tudo vai por OTA (exceto se um dia
adotarmos um SDK nativo, fora do escopo).

## 3. Esquema (migração)

```sql
create table public.app_traces (
  id bigint generated always as identity,
  created_at timestamptz not null default now(),
  occurred_at timestamptz not null,
  session_id uuid not null,
  trace_id uuid,
  span_id text,
  parent_span_id text,
  user_id uuid references auth.users on delete cascade,
  install_id uuid not null,
  platform text not null check (platform in ('ios','android','web')),
  os_version text,
  device_model text,
  app_version text not null,
  runtime_version text,
  update_id text,
  kind text not null check (kind in ('ble','db','fn','nav','ui','error','lifecycle','log')),
  name text not null check (length(name) <= 80),
  level text not null default 'info' check (level in ('debug','info','warn','error')),
  duration_ms integer,
  payload jsonb not null default '{}' check (pg_column_size(payload) <= 8192),
  error jsonb,
  primary key (id, created_at)
) partition by range (created_at);
create index on public.app_traces (session_id, occurred_at);
create index on public.app_traces (user_id, occurred_at desc);
create index on public.app_traces (created_at);
alter table public.app_traces enable row level security;

create table public.trace_overrides (
  user_id uuid primary key references auth.users on delete cascade,
  level text not null check (level in ('off','sampled','full')),
  expires_at timestamptz not null,
  note text
);
alter table public.trace_overrides enable row level security;

create table public.trace_config (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  default_level text not null default 'full',
  sample_rate numeric not null default 1.0,
  max_events_per_session integer not null default 5000
);
alter table public.trace_config enable row level security;
insert into public.trace_config default values;
```

- Sem policies: `anon` e `authenticated` não leem nem escrevem. Só a função (service role)
  escreve. Leitura via SQL editor ou `supabase db query --linked`.
- Particionamento nativo por dia (`partition by range (created_at)`, dias em UTC), sem
  pg_partman. `maintain_app_traces_partitions()` cria as partições de ontem até hoje + 3
  (`app_traces_pYYYYMMDD`, com RLS e sem grant para `anon`/`authenticated`) e faz `drop` das
  partições com 7 dias ou mais. Roda na migração e diariamente no pg_cron
  (`app-traces-partitions`, 00:17 UTC).
- Retenção: 7 dias para tudo. Limpeza de `cron.job_run_details` no mesmo job.
- Exclusão de conta: `on delete cascade`. Conferir que `delete-account` apaga `auth.users`.

## 4. Edge Function `trace-ingest`

- `POST` com `{ session, events[] }`. Pega o usuário do JWT; ignora `user_id` do client.
  Sem sessão (antes do cadastro) aceita com `user_id null` e `install_id`. No cadastro,
  associa linhas do mesmo `install_id` das últimas 24 h (como a migração do AsyncStorage).
- Lê `trace_config` (cache 60 s) e `trace_overrides` do usuário. Sem override válido, o nível
  é `trace_config.default_level` (padrão `full`). `enabled=false` ->
  responde `{level:'off'}` e não grava (kill switch sem release).
- Limites: 200 eventos e 256 KB por request; `max_events_per_session`; payload > 8 KB
  é cortado com `"truncated": true`. Limite de taxa por `install_id` (mesma técnica do
  limite horário de `replace_plan`).
- Refaz o scrub de PII no servidor (seção 7).
- Um insert em lote. Resposta: `{ level, sample_rate, flush_ms }`.

## 5. Client (`lib/trace/`, arquivos <= 200 linhas, sem comentários, sem `any`)

- `traceTypes.ts`: mapa tipado nome -> payload, com allowlist de chaves por evento
  (mesmo padrão de `lib/analyticsPayload.ts`).
- `trace.ts`: `trace(kind, name, payload)`, `startSpan(name)` -> `end(payload)`,
  `traceError(e)`. No-op com oposição do usuário (interruptor desligado) ou com nível `off`. Registrar é só um push num
  array; tudo em try/catch como `lib/clarity.ts`.
- `traceBuffer.ts`: anel de 500 eventos em memória; grava no AsyncStorage
  `paceless:trace-buffer` no máximo a cada 5 s, no background e ao chegar a 100 eventos.
  Cópia local com teto de 2.000 (descarta os mais antigos).
- `traceFlush.ts`: envia a cada 15 s com app ativo (30 s em `sampled`) e no background.
  Backoff exponencial. Usa `fetch` próprio, não o client rastreado. Serialização dentro de
  `InteractionManager.runAfterInteractions`.
- `scrub.ts`: seção 7.
- `tracedFetch` em `lib/supabase.ts` via `global: { fetch }`:
  - método, caminho (`/rest/v1/profiles`, `/functions/v1/...`, `/rpc/...`), query com valores
    removidos (`id=eq.<redacted>`);
  - status, `duration_ms`, bytes, linhas (`content-range` ou tamanho do array), chaves de
    topo da resposta, `code`/`message` em >= 400;
  - em `full`: só o formato da 1a linha (`types`: chave -> tipo, ex. `{"bpm":"number"}`),
    nunca valores. Corpo lido por `response.clone()` só em `full` ou erro;
  - `/auth/v1/*`: só status e duração. Ignora o próprio endpoint de trace.
  - [supabase-js#1620](https://github.com/supabase/supabase-js/issues/1620) não se aplica na
    2.118.0: teste com `createClient(..., { global: { fetch } })` mostrou o fetch próprio
    recebendo `/rest/v1/<tabela>`, `/rest/v1/rpc/...`, `/functions/v1/...` e `/storage/v1/...`.
- BLE: `onTrace` opcional na sessão BLE (eventos na `docs/cinta/spec-v2.md`, seção 8).
- Navegação: `components/TraceTracker.tsx` como o `ClarityTracker`, com `usePathname()`;
  grava o template da rota (`/treino/[id]`), nunca valores.
- Tela: `ui.state` para estados relevantes (o que o usuário viu) e `ui.press` nos toques
  principais.
- Erros: `ErrorUtils.setGlobalHandler` encadeado + promessas rejeitadas sem tratamento;
  mensagem e 10 primeiras linhas da pilha.

## 6. Níveis e controles

- Níveis: `off`, `sampled` (só `error`, `warn`, `lifecycle` + 10% das sessões completas),
  `full` (tudo, inclusive payload BLE cru e linhas de resposta limpas).
- Padrão para todos: `full` (`trace_config.default_level`). `sample_rate` (padrão 1.0) vale
  quando o nível é `sampled`: fração das sessões que gravam tudo.
- Baixar para todos: `update trace_config set default_level = 'sampled', sample_rate = 0.1`.
- Baixar para um usuário, sem release:
  `insert into trace_overrides values ('<uuid>', 'sampled', now() + interval '7 days', 'motivo')`
  (ou `off`).
- A função devolve o nível efetivo em cada resposta; o client guarda em cache.
- Kill switch global: `update trace_config set enabled = false`.

## 7. Privacidade e LGPD

Detalhes e teste de balanceamento em `docs/telemetria/compliance.md`.

- Base legal: legítimo interesse (art. 7º, IX) para diagnóstico técnico. Coleta ligada para
  todos, sem opt-in. Interruptor "Diagnóstico do app" em Preferências (ligado por padrão)
  para oposição: desligar para a coleta e apaga o buffer.
- Nunca coletar: e-mail, nome, telefone, tokens, senhas, GPS/rotas, fotos, textos livres.
- FC crua permitida no `full` (decisão do produto). FC pode ser dado sensível (art. 11), que
  não admite legítimo interesse: risco aberto, depende de validação jurídica (compliance.md).
- Scrub (client e servidor):
  - remove chaves que casam `/email|name|phone|token|password|lat|lng|lon|route|avatar|birth|weight|height|address/i`
    (sem exceção: `device_name` também sai, nome de aparelho pode ter nome de pessoa,
    ex. "iPhone de Fulano"; para a cinta usar `device_kind`/`model`);
  - regex para e-mail e JWT dentro de strings -> `<redacted>`;
  - strings até 64 caracteres; profundidade até 4; valores de query removidos;
  - id BLE com hash (no Android é o MAC).
- Pseudonimização: `user_id` UUID, `install_id` aleatório.
- Direitos do titular: exclusão em cascata; exportação pode incluir `app_traces`.
- Política de privacidade: atualizada em `content/legal/privacyData.ts` (dados coletados, base
  legal, Supabase como operador, retenção de 7 dias, como desativar).

## 8. Custo e desempenho

- ~200 eventos por sessão em `sampled`, 2 a 5 mil em `full`; ~400 B por linha.
  Com `full` para todos: 100 usuários x 1 sessão/dia x 3.000 x 7 dias ~ 2,1 M linhas,
  ~0,9 GB com índices. Baixar `default_level`/`sample_rate` se chegar perto do limite do plano.
  Baixar `sample_rate` se chegar perto do limite do plano.
- Chamadas à função: 1 a cada 15-30 s por sessão ativa, só com eventos pendentes.
- No aparelho: registrar é push em array; AsyncStorage no máximo a cada 5 s; corpos só em
  `full`/erro. Meta: nenhuma queda mensurável na troca de abas.

## 9. Consultas para ver os traces

View `trace_sessions` (só service role):
```sql
create view public.trace_sessions as
select session_id, user_id, min(app_version) app_version, min(platform) platform,
       min(occurred_at) started, max(occurred_at) ended, count(*) events,
       count(*) filter (where level = 'error') errors
from public.app_traces group by session_id, user_id;
```

Linha do tempo de um usuário:
```sql
select occurred_at, kind, name, duration_ms, payload, error
from app_traces
where user_id = '<uuid>' and occurred_at > now() - interval '2 hours'
order by occurred_at;
```

BLE de uma sessão:
```sql
select occurred_at, name, payload from app_traces
where session_id = '<uuid>' and kind = 'ble' order by occurred_at;
```

Chamadas lentas ou com erro:
```sql
select name, payload->>'path' path, count(*), percentile_cont(0.95) within group (order by duration_ms) p95,
       count(*) filter (where level = 'error') errors
from app_traces where kind = 'db' and occurred_at > now() - interval '1 day'
group by 1, 2 order by p95 desc limit 20;
```

Script `scripts/trace-show.sh <session_id|user_id> [--since 2h]` usando
`supabase db query --linked`. Depois: notebook SQL ou página privada com filtros.

## 10. Rollout

1. Migração + `trace-ingest` no Supabase local (config fora do repo). Verificar: insert/select
   como `anon`/`authenticated` negados; limites e kill switch com curl.
2. `lib/trace/*` com testes de `scrub` e do buffer.
3. `tracedFetch`, BLE, navegação, erros. Verificar no Galaxy A12 (Metro 8083) contra o
   Supabase local: eventos chegam e nada sensível aparece.
4. Consentimento em Preferências; `docs/telemetria/compliance.md`; script.
5. `npx tsc --noEmit` e `npx eslint .`.
6. Produção (com aprovação explícita, fora deste escopo): validação jurídica (compliance.md),
   migração (`enabled=true`, `default_level='full'`) e OTA.

## 11. Decisões para confirmar

- Decidido: `full` para todos, retenção de 7 dias, partição diária, legítimo interesse com
  oposição em Preferências.
- Traces antes do cadastro ficam e são ligados à conta no signup.
- FC crua só em `full`.
- Nenhuma lib nova.

## 12. Implementação (branch `feat/telemetry`)

- Migração `20261218100000_app_traces.sql`: tabela particionada por dia,
  `maintain_app_traces_partitions`, `link_install_traces`, view `trace_sessions`, job pg_cron.
  Testes SQL em `supabase/tests/app_traces.sql`.
- Função `trace-ingest` + lógica pura em `supabase/functions/_shared/trace/` (scrub, validação,
  nível, cotas). O client importa o mesmo `scrub.ts`.
- Client em `lib/trace/`: `trace.ts` (API), `traceBuffer.ts`, `traceRules.ts`, `traceStorage.ts`,
  `traceFlush.ts`, `tracedFetch.ts`, `fetchInfo.ts`, `errorHandler.ts`. `TraceTracker` no layout raiz.
- Diferenças da proposta: buffer único de 2.000 (sem anel separado de 500); sem
  `InteractionManager` (removido do RN do SDK 58); filtro de chaves por token em vez do regex
  solto (o regex pegava `latency`); sem allowlist tipada por evento, o scrub é a barreira;
  rejeições de promessa não tratadas capturadas via `HermesInternal.enablePromiseRejectionTracker`
  (`error.unhandled_rejection`); `device_model` = marca + modelo no Android
  (`Platform.constants`), `null` no iOS (precisaria de `expo-device`, não instalado).
- Navegação grava `{ screen }`: a chave `route` era removida pelo scrub (token de GPS) e o
  evento chegava vazio (achado no teste no A12).
- Falhas da função: erro ao ler `trace_config`, `trace_overrides` ou ao contar cotas responde
  503 (fail closed, nada gravado; o client re-tenta com backoff). `link_install_traces` roda
  uma vez por `install_id`+usuário por instância da função, erro só vai para o log.
- Ponto de integração da cinta: `traceSink` (`TraceSink` em `traceTypes.ts`) com
  `event(kind, name, payload, level)` e `isFull()`. A branch da cinta define a mesma forma
  localmente e recebe o `traceSink` depois.
