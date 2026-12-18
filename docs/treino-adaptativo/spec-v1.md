# Treino adaptativo v1: spec

Fonte: `docs/pesquisa/treino-adaptativo.md` (seção 5). Branch `feat/adaptive-training-v1`, worktree `/mnt/dados/projects/github/paceless_adaptive`.

## Restrições

- Sem push, sem OTA, sem migration ou deploy no projeto de produção. Testes com Supabase local (`supabase start`) ou, se não der, só testes unitários do motor.
- Decisão só no servidor (Edge Function + SQL). Sem LLM. Sem lib nova.
- Contas de teste apenas. UI testada no A12 (RX8T10EZ26E) com Metro servindo o worktree.
- Código: sem comentários, sem `any`, tokens do tema, ícones lucide, UI em PT-BR, arquivos com até 200 linhas.

## Estado atual relevante (lido no código)

- `activities.perceived_effort` é texto de 5 níveis (`very_easy` .. `very_hard`), não 1 a 10. Capturado em `app/(app)/workout/summary.tsx` via `lib/perceivedEffort.ts` (com fila offline).
- `activities.user_plan_workout_id` já faz o vínculo atividade → sessão (o doc chama de `plan_session_id`). Não criar coluna nova.
- `user_plans.status` já aceita `paused`. `user_plan_workouts.status`: `scheduled`, `in_progress`, `paused`, `completed`, `interrupted`, `cancelled`. Não existe motivo de pulo hoje.
- `plan_week_state(p_user, p_today)` calcula `closed`, `completed`, `eligible`, `minimum` (2/3), `block_reason` (`not_closed`, `below_minimum`, `locked`).
- `advance_plan_week(p_today)` / `repeat_plan_week(p_today)` usam `auth.uid()` e validam `p_today` contra a data de hoje. Um job com service role não consegue chamá-las como estão.
- Testes: `npm test` roda `node --test` em `lib/**/*.test.ts` e `supabase/functions/**/*.test.ts`. O motor fica em `supabase/functions/_shared/adapt/` e é testado por esse runner.

## Escopo

### 1. Captura pós-corrida (resumo da atividade)

- Mantém o RPE atual de 5 níveis. Mapeamento para o motor: `very_easy`=2, `easy`=3, `moderate`=5, `hard`=7, `very_hard`=9. `rpe_high` = `very_hard` (equivale a ≥ 8). Ver decisão D1.
- Novo bloco "Sentiu alguma dor?" no resumo: escala 0 a 10 (padrão 0, um toque) e, se dor ≥ 1, toggle "A dor mudou seu jeito de correr?" (`pain_altered_gait`).
- Dia seguinte: na primeira abertura do app após a data da corrida (até 72 h), card "Como está a dor hoje?" com sim/não para `pain_next_day` na corrida mais recente com dor ≥ 1. Sem push nova na v1 (D5).
- Interrupção por dor: o fluxo de interromper treino ganha o motivo "Dor". Esse motivo grava `skip_reason = 'pain'` e `pain_stopped = true`, e leva para a tela de pausa (item 5).
- Persistência: grava em `session_feedback` (insert do próprio usuário, RLS). Sai pela mesma fila offline do RPE para não perder dado sem rede. Pré-cadastro: entra no AsyncStorage e migra no signup junto com o resto.

### 2. Tabelas de eventos (migrations novas)

`session_feedback` (eventos imutáveis, só insert):
- `id`, `user_id` (default `auth.uid()`, FK `auth.users` on delete cascade), `user_plan_workout_id` (nullable, on delete set null), `activity_id` (nullable, on delete cascade), `rpe` smallint 1..10 nullable, `pain_level` smallint 0..10 nullable, `pain_location` text nullable, `pain_altered_gait` bool nullable, `pain_next_day` bool nullable, `pain_stopped` bool default false, `completed_fraction` numeric 0..1 nullable, `skip_reason` text check em (`time`, `fatigue`, `pain`, `weather`, `motivation`, `other`) nullable, `created_at`.
- Várias linhas por sessão são permitidas (ex.: dor no dia seguinte entra como linha nova). O motor usa a mais recente por campo.
- RLS: select e insert com `user_id = (select auth.uid())`. Sem update ou delete para `authenticated`. Grant de insert por coluna, sem `user_id` forjável e sem `created_at`.

`plan_adjustments` (log de decisões):
- `id`, `user_id` (cascade), `user_plan_id` (cascade), `week_number`, `attempt`, `decision` check em (`advance`, `hold`, `repeat`, `regress`, `pause`), `steps` smallint (semanas voltadas), `source` check em (`rule`, `manual`), `rule_version` text, `rule_fired` text, `reason` text (PT-BR, mostrado ao usuário), `inputs` jsonb, `capped` bool, `applied` bool, `created_at`. Único em (`user_plan_id`, `week_number`, `attempt`, `source`) quando `source = 'rule'` para idempotência do job.
- RLS: só select com `user_id = (select auth.uid())`. Escrita só por função `security definer` / service role.
- `llm` fica fora do check na v1; entra quando houver LLM.

`user_physiology_estimates`: fica fora da v1 (FC não decide nada). `longest_30d` é calculado na hora a partir de `activities`. Ver D7.

### 3. Motor de regras puro

Local: `supabase/functions/_shared/adapt/` (`types.ts`, `inputs.ts`, `rules.ts`, `cap.ts`, `reason.ts` + `*.test.ts`). Sem I/O, sem `Date.now()` (a data entra como parâmetro). `RULE_VERSION = 'v1.0'`.

Entrada `WeekInputs`: `done`, `planned`, `rpeValues[]`, `painMax`, `painAlteredGait`, `painNextDay`, `painStopped`, `completedFractions[]`, `skipReasons[]`, `daysSinceLastRun` (nullable), `longest30dSeconds` (nullable), `sessionsObservedTotal`, `weekNumber`, `isLastWeek`, `nextWeekLongestSessionSeconds`, `onboardingSessionSeconds`.

Ordem (primeira que casa vence):

| # | Condição | Decisão |
|---|---|---|
| 0 | `painStopped` | `pause` (plano pausado, pede reavaliação) |
| 1 | `painMax ≥ 4` ou `painAlteredGait` ou `painNextDay` ou pulo `pain` | `regress` 1 semana + aviso de orientação |
| 1b | `painMax` 1..3 | `hold` |
| 2 | `daysSinceLastRun ≥ 28` | `regress` para a semana 1 (D3) |
| 3 | 14..27 dias | `regress` 2 |
| 4 | 7..13 dias | `regress` 1 |
| 5 | `done = 0` e nenhum pulo `time`/`weather` | `regress` 1 |
| 6 | `rpeHigh ≥ 2`, ou `rpeHigh ≥ 1` com `done ≤ 2` | `repeat` |
| 7 | `done < 2` (ou abaixo do mínimo 2/3 do `plan_week_state`) | `repeat` |
| 8 | `done ≥ 2` e (`rpeAvg > 5` ou `completedAvg < 0,8`) | `hold` |
| 9 | resto | `advance` |

Detalhes:
- `done = 0` com pulos `time`/`weather` cai na regra 7 (`repeat`), nunca recua.
- Sem RPE: a sessão conta em `done` e fica fora de `rpeAvg`. Sem nenhum RPE na semana: regra 8 usa só `completedAvg`. Sem `completed_fraction`: assume 1 para sessão `completed`.
- `hold` e `repeat` aplicam a mesma RPC (`repeat_plan_week`); a diferença é só o texto e o log.
- Regressão nunca vai abaixo da semana 1.
- Confiança: `sessionsObservedTotal < 3` limita a 1 passo (`regress` 2 vira 1; regra 2 vira `regress` 1). Pausa e dor não são limitadas.
- Cold start (semana 1, calibração): RPE `very_hard`, dor ≥ 4 ou sessão incompleta na primeira sessão força no máximo `repeat`; avanço na semana 1 exige as 2 primeiras sessões completas com RPE ≤ `easy`. A troca de estágio dentro da semana (sessão seguinte) fica fora da v1 (D6).
- Semana travada (`block_reason = 'locked'`, plano free) ou última semana: `advance` é registrado como decisão mas não aplicado (`applied = false`) com motivo próprio.
- Trava de segurança (depois da decisão, só para `advance`): `teto = max(1,1 × longest30d, longest30d + 300 s)`; sem histórico, `teto = onboardingSessionSeconds`. Se a maior sessão da próxima semana passar do teto: `advance` com `capped = true` (D2). Não se aplica a bloco contínuo.

Testes: tabela exaustiva cobrindo cada regra, as bordas (dor 3/4, pausa 6/7/13/14/27/28, RPE 5/5,1, fração 0,79/0,8, done 1/2), a ordem de precedência (dor vence pausa, pausa vence RPE), pulos `time`/`weather` vs outros, confiança < 3, cold start, semana 1 sem regressão, cap com e sem histórico, piso de +5 min, e texto PT-BR de cada `rule_fired`.

### 4. Edge Function `adapt-plan-weekly`

- Agendada por `pg_cron` + `pg_net` na migration: todo dia às 03:00 BRT (06:00 UTC), chama a função com o segredo do job (Vault), igual ao padrão do `push` se houver; se não, header `x-cron-secret` comparado com `timingSafeEqual`. Diária porque cada usuário fecha a semana num dia diferente.
- Seleciona planos `active` cuja semana fechou (`plan_week_state.closed`) e ainda não têm `plan_adjustments` com `source = 'rule'` para (`week_number`, `attempt`). Processa em lotes.
- Agrega entradas por SQL (função `adapt_week_inputs(p_user, p_today)` `security definer`, executável só por `service_role`) e roda o motor.
- Aplicação via novas funções internas, só `service_role`:
  - `apply_plan_adjustment(p_user, p_today, p_decision, p_steps, p_log jsonb)`: trava `pg_advisory_xact_lock` do usuário, revalida o estado, aplica e grava `plan_adjustments` na mesma transação.
  - Para não duplicar a lógica de avançar/repetir, extrair o corpo de `advance_plan_week`/`repeat_plan_week` em `_advance_plan_week_for(p_user, p_today)`/`_repeat_plan_week_for(...)`; as RPCs públicas passam a chamá-las com `auth.uid()`. Comportamento manual idêntico.
  - Nova `_step_back_plan_week_for(p_user, p_today, p_steps)`: `current_week = greatest(1, week - steps)`, `current_attempt` = próximo attempt livre daquela semana, reagenda as sessões `scheduled` a partir de `plan_next_week_start`, interrompe abertas com `interruption_reason = 'superseded'`. Precisa criar as linhas de `user_plan_workouts` do novo attempt como o `repeat` faz.
  - `pause`: `user_plans.status = 'paused'`, sessões abertas `interrupted`.
- Erro em um usuário não para o lote; log estruturado sem dado de saúde.

Manual:
- Botões de avançar/repetir continuam. A RPC manual grava `plan_adjustments` com `source = 'manual'` e motivo fixo.
- Se o usuário já decidiu manualmente a semana, o job não faz nada (o estado mudou e a semana deixa de estar fechada).
- Retomar plano pausado: botão "Retomar plano" que chama `resume_plan(p_today)` (RPC com `auth.uid()`), volta para `active`, `regress` 1 semana e grava `source = 'manual'`. Ver D4.

### 5. UI

Tela do plano (`app/(app)/(tabs)/plan/`):
- Card "Ajuste da semana" com a última decisão (`plan_adjustments`, leitura via RLS): ícone lucide por decisão (`TrendingUp` avançar, `Repeat` manter/repetir, `TrendingDown` voltar, `PauseCircle` pausa), título curto e o `reason`. Some depois que a semana nova tiver 1 sessão concluída. Hook novo em `hooks/` só de leitura.
- Plano pausado: banner com `HeartPulse`, texto "Seu plano está pausado porque você relatou dor que interrompeu a corrida. Descanse e, se a dor persistir, procure um profissional de saúde (médico ou fisioterapeuta) antes de voltar." e botão "Retomar plano".
- Fim de corrida interrompida por dor: mesma orientação na hora, sem diagnóstico.

Textos de motivo (PT-BR, tom "sem culpa", gerados no motor; exemplos):
- advance: "Você completou {done} corridas com esforço tranquilo. Bora para a semana {n}!"
- hold: "Semana boa! Vamos repetir com a mesma carga para consolidar."
- repeat (RPE): "{k} corridas ficaram muito pesadas. Vamos repetir a semana."
- repeat (aderência): "Faltaram treinos para fechar a semana. Vamos repetir, sem pressa."
- regress (pausa): "Você ficou {d} dias sem correr. Voltamos {s} semana(s) para retomar com segurança."
- regress (dor): "Você relatou dor. Voltamos 1 semana; tire 2 a 3 dias sem correr. Se a dor continuar, procure orientação profissional."
- capped: "Avançamos com a sessão mais longa limitada a {min} min para subir com segurança."

Clarity: telas com dor e o card de ajuste ficam mascaradas/pausadas, seguindo o padrão do branch `feat/clarity` quando ele entrar.

## Plano de verificação

1. Motor: `npm test` verde com a tabela exaustiva.
2. SQL: `supabase start` + `supabase db reset` local, seed com conta de teste, cenários (avançar, manter, repetir, voltar 1/2, voltar para semana 1, pausa, travada free, idempotência rodando o job 2 vezes, manual depois do job e vice-versa, RLS: outro usuário não lê nem escreve). Se o Supabase local não subir, registrar e ficar só no item 1.
3. Edge Function: `supabase functions serve` local, chamada com e sem segredo.
4. App: `npx tsc --noEmit`, `npx eslint .`, A12 com Metro do worktree apontando para o Supabase local (ou prod só leitura para telas).

## Decisões de produto pendentes (Pedro)

- D1. RPE: manter os 5 níveis (mapeados) ou trocar por 1 a 10, como a pesquisa pede? A spec mantém os 5 para não mudar a UI aprovada. RPE obrigatório? Hoje é opcional.
- D2. O app muda o plano sozinho (proposto aqui) ou só sugere e o usuário confirma? (pergunta 2 do doc). "Avanço pela metade" com cap: a spec só limita a duração e avança; não existe semana intermediária no plano.
- D3. Voltar semanas é aceito (pergunta 6)? Pausa ≥ 28 dias: semana 1 ou 2? Proposto: semana 1.
- D4. Retomar depois de pausa por dor: libera sozinho com 1 semana a menos (proposto) ou exige confirmação tipo "já estou sem dor"?
- D5. Lembrete de "dor no dia seguinte" por push ou só card no app (proposto: card).
- D6. Calibração da primeira sessão (descer estágio já na sessão seguinte) e perguntas novas de onboarding/PAR-Q ficam para v1.1.
- D7. Adaptação é free ou premium (pergunta 7)? Proposto: todos, porque a regra de dor é de segurança.
- D8. LGPD: dor é dado de saúde sensível e pede consentimento específico antes de gravar. Sem consentimento definido, a v1 não deve ir para produção. Precisa de texto jurídico e lugar no fluxo (pergunta 9).
- D9. Thresholds (RPE média > 5, dor ≥ 4, pausas 7/14/28) são convenção; aceitar como v1.0 (pergunta 5).
- D10. Motivos de pulo (`skip_reason`) não existem na UI hoje. A v1 só captura "Dor" na interrupção; o seletor completo de motivo para sessão pulada fica para depois?
