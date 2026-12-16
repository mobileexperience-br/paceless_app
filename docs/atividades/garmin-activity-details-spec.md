# Garmin Activity Details — spec de ingestão

## Problema

As corridas do Pedro chegam do Garmin (`source = 'garmin'`, `source_name = 'Garmin fenix 8'`)
pelo `watch-webhook`. `supabase/functions/_shared/watch/garmin.ts` só mapeia o **resumo**
(`activities` / Activity Summary). Resultado em prod: `route = null`, `splits = null`,
nenhuma linha em `activity_samples`. A tela de detalhe (`app/(app)/activity/[id].tsx`,
`hooks/useActivityDetail.ts`, `lib/activityDetail/*`) não tem o que desenhar (mapa,
parciais, ritmo, FC, elevação — ver `detalhe-atividade-spec.md`, R13–R22).

Objetivo: consumir o tipo **Activity Details** do Garmin e gravar rota, parciais por km e
série temporal (FC, ritmo/velocidade, elevação, distância, cadência).

## O que a tela consome hoje

- `activities.route`: jsonb `[{latitude, longitude, timestamp}]` (`timestamp` em ms epoch,
  ver `lib/geo.ts` / `derive.ts`). Limite: 20 000 pontos (`activities_route_max_length`).
- `activities.splits`: jsonb `[{index, meters, seconds}]` (`lib/splits.ts`). Limite: 1 000.
- `activity_samples`: `(activity_id, user_id, t_offset_s, hr_bpm)`, PK
  `(activity_id, t_offset_s)`, `hr_bpm between 30 and 230`. Lido com
  `select('t_offset_s,hr_bpm')` paginado.

## Payload do Garmin (Activity Details)

Fontes: [Activity API Features](https://developer.garmin.com/gc-developer-program/activity-api/),
[Activity API (enterprise)](https://developer.garmin.com/gc-developer-program/enterprise/activity-api/),
[Terra — Garmin GPS/laps](https://docs.tryterra.co/faq/help-topics/data-api-sdk/provider-coverage-and-per-provider-data-availability/garmin-activity-gps-laps-location),
[Fitabase — dicionário Garmin](https://fitabase.com/media/2193/fitabase-garmin-data-dictionary.pdf),
[fórum Garmin — retenção/backfill](https://forums.garmin.com/developer/connect-iq/f/showcase/409293/data-retention-period-for-wellness-api).
A documentação oficial completa (PDF "Activity API" v1.x) só é acessível no portal de
desenvolvedor aprovado. **Campos marcados (NV) não foram verificados em fonte pública** e
devem ser confirmados com uma notificação real no ambiente de avaliação antes do merge.

Push (dados inline):

```json
{ "activityDetails": [ {
  "userId": "...", "summaryId": "1234-detail" (NV), "activityId": 1234,
  "summary": { "activityType": "RUNNING", "startTimeInSeconds": 0, "durationInSeconds": 0,
               "distanceInMeters": 0, "deviceName": "..." },
  "samples": [ { "startTimeInSeconds": 0, "latitudeInDegree": 0, "longitudeInDegree": 0,
                 "elevationInMeters": 0, "heartRate": 0, "speedMetersPerSecond": 0,
                 "stepsPerMinute": 0 (NV), "totalDistanceInMeters": 0,
                 "timerDurationInSeconds": 0 (NV), "clockDurationInSeconds": 0 (NV),
                 "movingDurationInSeconds": 0 (NV), "powerInWatts": 0 (NV) } ],
  "laps": [ { "startTimeInSeconds": 0 } ]
} ] }
```

Ping (sem dados): `{ "activityDetails": [ { "userId": "...", "callbackURL":
"https://apis.garmin.com/wellness-api/rest/activityDetails?uploadStartTimeInSeconds=..&uploadEndTimeInSeconds=..&token=.." } ] }`
(NV o path exato). O GET devolve um array de objetos no mesmo formato do push.

Observações:
- Qualquer campo de amostra pode faltar (esteira sem GPS, relógio sem FC).
- `startTimeInSeconds` da amostra é epoch absoluto; intervalo típico 1 s (pode ser maior
  em "smart recording").
- Detalhes são entregues **apenas para atividades com até 24 h** (NV) e o payload pode
  passar de 1 MB.

## Decisão de schema (mínima)

1. **Rota e parciais** reaproveitam `activities.route` e `activities.splits` — o app já lê
   esses formatos, nada muda no client.
2. **Série temporal**: estender `activity_samples` com colunas opcionais, em vez de tabela
   nova (mesma chave `t_offset_s`, mesma RLS, mesma paginação):

```sql
alter table public.activity_samples
  add column speed_mps real check (speed_mps between 0 and 20),
  add column elevation_m real check (elevation_m between -500 and 9000),
  add column distance_m real check (distance_m between 0 and 1000000),
  add column cadence_spm smallint check (cadence_spm between 0 and 300);
```

   `hr_bpm` já é nullable. Lat/lng **não** vão para `activity_samples` (já ficam em
   `route`; duplicar dobra o volume sem uso na tela).
3. Sem mudança de RLS: o webhook usa service role; as policies `select/insert/delete own`
   continuam valendo para o client. Grants de `insert` para `authenticated` cobrem as novas
   colunas (grant de tabela, não por coluna).
4. Arquivo: `supabase/migrations/<timestamp>_activity_samples_detail_columns.sql`
   (`supabase migration new activity_samples_detail_columns`). **Não aplicar em prod.**

Rejeitado: tabela `activity_streams` com arrays jsonb (mais compacto, mas exige novo
caminho de leitura no app e nova RLS) — vale reavaliar se o volume incomodar
(1 h de corrida ≈ 3 600 linhas).

## Parsing (Edge Function)

Novo arquivo `supabase/functions/_shared/watch/garminDetails.ts` (≤200 linhas):

- `parseGarminDetails(item): ActivityDetails | null` — devolve
  `{ externalId, activity: NormalizedActivity | null, route, splits, samples }`.
  - `externalId = text(item.activityId) ?? stripDetailSuffix(text(item.summaryId))`.
    **Nuance**: o resumo é gravado com `activityId` (`parseGarminActivity` prefere
    `activityId`); o `summaryId` do detalhe tem sufixo `-detail` (NV). Remover o sufixo
    garante o mesmo `external_id`.
  - `activity` vem de `parseGarminActivity({...item.summary, activityId})` para permitir
    criar a linha se o detalhe chegar antes do resumo.
  - `route`: amostras com lat/lng finitos e dentro de ±90/±180 →
    `{latitude, longitude, timestamp: startTimeInSeconds*1000}`; descartar (0,0); se passar
    de 20 000, decimar uniformemente mantendo primeiro e último.
  - `samples`: `t_offset_s = startTimeInSeconds - summary.startTimeInSeconds` (≥0, inteiro,
    deduplicar pelo último valor); `hr_bpm` só se 30–230; demais colunas só se dentro dos
    checks, senão `null`. Linha só entra se tiver ao menos um valor.
  - `splits`: usar `advanceSplits` + `withPartialSplit` de `lib/splits.ts` com
    `totalDistanceInMeters` e `startTimeInSeconds` (1 000 m). Se `lib/splits.ts` não puder ser
    importado pelo Deno (alias `@/`), extrair a lógica pura para
    `supabase/functions/_shared/splits.ts` e fazer `lib/splits.ts` reexportar — sem duplicar.
    Sem `totalDistanceInMeters`, integrar `speedMetersPerSecond × Δt`.
- `parseGarminPayload` passa a ler também `payload.activityDetails` e emite
  `WebhookEvent` com novo campo `details: ActivityDetails | null` e `detailsUrl` para ping.
- `WebhookEvent` / `WatchProvider` em `types.ts`: adicionar `details` opcional e
  `fetchDetails?(connection, url)`; Polar/Coros não mudam (campo `null`).
- Ping: reutilizar `authorizedFetch` com a mesma checagem `url.startsWith(API_BASE)`.

## Persistência

Novo `supabase/functions/_shared/watch/ingestDetails.ts`:

1. Se `details.activity` existe, chamar `storeActivity` (cria se faltar; idempotente).
2. Buscar `id` em `activities` por `(user_id, source='garmin', external_id)`. Se não
   existe (ex.: bloqueado por sobreposição com outra fonte ou tipo não corrida/caminhada),
   ignorar — sem erro.
3. `update activities set route, splits where id = ? and route is null and splits is null`
   — não sobrescreve dados já existentes; reenvio é no-op.
4. `activity_samples`: `upsert` em lotes de 1 000 com `onConflict: 'activity_id,t_offset_s'`
   (idempotente; reprocessar substitui pelos mesmos valores).
5. `touchLastSync` como hoje.

Limites: corpo do webhook até ~10 MB aceito (Edge Functions suportam); recusar >20 000
amostras por atividade (truncar com decimação). Garmin reenvia em erro 5xx, então falha de
lote deve retornar 500 como o fluxo atual.

## Testes (`npm test`, Node test runner)

- `garminDetails.test.ts`: push completo, ping, sem GPS (esteira), sem FC, `summaryId` com
  sufixo, amostras fora de faixa, decimação acima de 20 000, parciais (5,2 km → 5 + parcial).
- `webhook.test.ts`: payload com `activities` + `activityDetails` juntos.
- Fixture real (anonimizada) capturada no ambiente de avaliação antes de fechar.

## Portal Garmin — passos para o humano (não automatizar)

1. Entrar em https://apis.garmin.com/tools/endpoints (Endpoint Configuration) com o app
   de produção/avaliação.
2. Em **Activity Details**, habilitar e apontar para a mesma URL do resumo:
   `https://<project>.supabase.co/functions/v1/watch-webhook?provider=garmin&token=<GARMIN_WEBHOOK_TOKEN>`.
   Escolher **Push** (dados inline) — evita o GET extra; o código aceita ping também.
3. Confirmar que o app tem a permissão de usuário "Activity" (já usada pelo resumo).
   Usuários existentes não precisam reconectar (NV — confirmar no portal).
4. Salvar e usar "Data Generator"/Summary Resender do portal para disparar um detalhe de teste.

## Backfill (opt-in, manual)

Atividades antigas do Pedro não recebem detalhes automaticamente. Procedimento documentado,
**executado só com aprovação**:

- `GET https://apis.garmin.com/wellness-api/rest/backfill/activityDetails?summaryStartTimeInSeconds=<a>&summaryEndTimeInSeconds=<b>`
  com o token OAuth do usuário (NV: janela máxima por chamada — usar ≤30 dias).
- Resposta 202; os dados chegam depois pelo webhook normal (push/ping), então a ingestão
  acima cobre o backfill sem código extra.
- Implementação sugerida: script Deno local (`scripts/garmin-backfill.ts`) que lê a
  conexão via service role e chama o endpoint — fora do app, sem deploy. Alternativa:
  pedir ao Pedro para reenviar pelo portal.
- O fórum relata que dados com mais de ~18 dias podem voltar vazios — esperar perda parcial.

## Arquivos a mudar

- `supabase/migrations/<ts>_activity_samples_detail_columns.sql` (novo)
- `supabase/functions/_shared/watch/garminDetails.ts` (novo) + `garminDetails.test.ts`
- `supabase/functions/_shared/watch/ingestDetails.ts` (novo)
- `supabase/functions/_shared/watch/garmin.ts` (payload `activityDetails`, `fetchDetails`)
- `supabase/functions/_shared/watch/types.ts` (`details`, `fetchDetails`)
- `supabase/functions/watch-webhook/index.ts` (chamar `storeDetails`)
- `supabase/functions/_shared/splits.ts` + `lib/splits.ts` (só se o import não funcionar)
- `supabase/functions/_shared/watch/webhook.test.ts`
- App (fase seguinte, fora desta spec): `useActivityDetail` passa a selecionar as novas
  colunas para ritmo/elevação/cadência.

## Fora do escopo

Deploy da função, aplicar migração em prod, escrita em prod, configuração do portal.

## Recuperação automática de detalhes (backfill)

Substitui o procedimento manual acima. Duas peças:

1. **Ao conectar o Garmin** (`watch-oauth-callback`): depois de salvar a conexão, dispara em
   segundo plano (`EdgeRuntime.waitUntil`) um backfill dos últimos 30 dias — `activities`
   numa chamada só e `activityDetails` em janelas de 24 h (30 chamadas). Falha não afeta a
   conexão; a sequência para no primeiro 400/401/403 (plano sem backfill).
2. **Recuperação horária** (`watch-details-recover`): pg_cron chama a função no minuto 17
   de cada hora. Ela busca (RPC `garmin_details_candidates`) atividades Garmin dos últimos 30
   dias com `route` nulo e sem `activity_samples`, de no máximo 5 usuários por execução,
   agrupa por usuário, junta as atividades em janelas ≤24 h e chama
   `GET /wellness-api/rest/backfill/activityDetails` com o token OAuth do usuário (renovado
   via `usableConnection`). Os dados chegam depois pelo ping normal do `watch-webhook`.
   Cada tentativa é registrada em `watch_backfill_attempts` (RPC `record_backfill_attempts`):
   no máximo 3 tentativas por atividade, com intervalo mínimo de 6 h.

Respostas Garmin: 202 = aceito; 409 = backfill duplicado (registrado, sem erro);
400/403/412 = não permitido (plano Starter/avaliação) — registrado e logado; 401 = token
inválido. Tudo aparece em `last_outcome` e no log da função.

NV: limite exato de janela por chamada no plano atual — usamos 24 h para detalhes e 30 dias
para resumos.

### Deploy (requer aprovação humana)

1. Gerar o segredo: `openssl rand -hex 32`.
2. Secret da função: `supabase secrets set WATCH_RECOVER_SECRET=<valor>`.
3. Vault (SQL editor, uma vez):
   ```sql
   select vault.create_secret('<mesmo valor>', 'watch_details_recover_secret');
   select vault.create_secret('https://twfqvvfpnspbdaytrerm.supabase.co', 'project_url');
   ```
   (Se `project_url` já existir, não recriar.) Os dois segredos precisam existir antes da
   migração: sem eles o job roda mas não faz nenhuma chamada (fica silencioso).
   Resposta 400 do Garmin vira `bad_request` em `last_outcome` (janela inválida).
4. Aplicar a migração `20261215130000_garmin_details_recover.sql` (cria `pg_cron`, `pg_net`,
   tabela, RPCs e o job `watch-details-recover-hourly`).
5. Deploy: `supabase functions deploy watch-details-recover --no-verify-jwt` e
   `supabase functions deploy watch-oauth-callback`.

### Como verificar

- Disparo manual:
  `curl -X POST https://twfqvvfpnspbdaytrerm.supabase.co/functions/v1/watch-details-recover -H "x-recover-secret: <valor>"`
  → `{"users":N,"results":{...}}`.
- `select * from cron.job_run_details order by start_time desc limit 5;`
- `select * from net._http_response order by created desc limit 5;`
- `select * from public.watch_backfill_attempts order by last_attempt_at desc;`
- Alguns minutos depois, conferir `activity_samples` / `route` das atividades tentadas.
- Desligar: `select cron.unschedule('watch-details-recover-hourly');`
