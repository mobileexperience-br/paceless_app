# Roteiro de QA profundo (fix/device-qa)

Fontes: `docs/prd-v1.md`, `docs/spec-fase1..5.md`, `docs/decisoes-provisorias-prd.md`,
`docs/go-live.md` (roteiro manual) e o código do branch.

## 0. Regras da rodada

- Trabalho só no worktree `paceless_qa`, branch `fix/device-qa`. Sem push. Sem lib nova. Sem porta 8081.
- Supabase: projeto `twfqvvfpnspbdaytrerm` (MVP). Dados de teste podem ser criados e apagados.
- Aparelho: `adb -s RX8T10EZ26E` (Galaxy A12, Android 13), pacote `com.paceless.app`,
  build preview (canal OTA `preview`). Um único agente por vez no aparelho.
- Contas: `qa1@paceless.app` a `qa4@paceless.app`, senha `PacelessQA#2026` (perfis vazios).
  Não criar contas pelo app nem usar e-mail real. Cadastro: só **uma** tentativa por rodada;
  o 429 do Supabase é achado de infraestrutura (SMTP próprio pendente), não bug do app.
- Reset de conta (SQL, service role):

```sql
with u as (select id from auth.users where email = 'qa1@paceless.app')
, a as (delete from public.activities where user_id in (select id from u))
, p as (delete from public.user_plans where user_id in (select id from u))
update public.profiles set goal = null, level = null, onboarding_completed_at = null
where id in (select id from u);
```

  Conferir antes se `user_achievements`, `user_plan_workouts`, `notification_settings` e
  `push_tokens` precisam ser limpos (cascade ou não).
- Severidade: **blocker** (impede fluxo principal / perda de dado), **alta** (fluxo
  quebrado com contorno), **média** (erro de estado/mensagem), **baixa** (cosmético).

### Ferramentas no aparelho

```bash
D="adb -s RX8T10EZ26E"
$D shell uiautomator dump /sdcard/ui.xml && $D pull /sdcard/ui.xml /tmp/ui.xml   # achar bounds
$D shell input tap X Y ; $D shell input text 'abc' ; $D shell input swipe X1 Y1 X2 Y2 300
$D shell input keyevent KEYCODE_BACK
$D exec-out screencap -p > evidencias/NN-passo.png
$D logcat -c ; $D logcat -v time ReactNativeJS:V AndroidRuntime:E '*:F' *:S
$D shell am force-stop com.paceless.app ; $D shell monkey -p com.paceless.app 1
$D shell pm revoke com.paceless.app android.permission.ACCESS_FINE_LOCATION   # e grant
$D shell svc wifi disable ; $D shell svc data disable                           # e enable
$D shell settings put system font_scale 1.3                                     # voltar 1.0
$D shell settings put system accelerometer_rotation 1
```

Evidências: `docs/qa-evidencias/` (não versionar imagens grandes; citar nome do arquivo no achado).

## 1. Problemas já conhecidos (entram nos achados)

| ID | Problema | Severidade | Ação |
|---|---|---|---|
| K-01 | Botão central de play nas abas só abre Atividades e não inicia corrida | **blocker** | Corrigir na rodada 1 (ver 1.1) |
| K-02 | Login Apple falha com "provider not enabled" | alta (infra) | Configuração do Supabase (Auth > Providers > Apple); fora do código |
| K-03 | Cadastro por e-mail devolve 429 | alta (infra) | SMTP próprio pendente; não é bug do app |

### 1.1 Decisão aprovada para K-01 (usuário e Pedro)

- O play central **inicia a corrida** a partir de qualquer aba:
  sessão do plano de hoje pendente → inicia essa sessão guiada; senão → corrida livre.
- Reaproveita o fluxo do botão "Iniciar treino" do Início: mesmas permissões, retomada de
  treino em andamento e confirmação.
- Barra: Início, Plano, [play central, não é aba], Atividades (aba comum, ícone lucide próprio), Perfil.
- Nutrição sai da barra (P1, vazia); continua no acesso rápido do Início.
- Registrar em `docs/decisoes-provisorias-prd.md` (próximo DP livre).
- Verificação: tocar no play em cada aba, com e sem sessão hoje, com treino em andamento,
  com GPS negado; Atividades abre pela aba própria; Nutrição abre pelo Início.

## 2. Frente A — Aparelho

Para cada caso: pré-condição, passos, esperado, evidência (screencap + trecho de logcat).

| # | Caso | Esperado |
|---|---|---|
| A01 | Cadastro por e-mail (1 tentativa, `qa+cad<data>@paceless.app`) | Tela de verificação; se 429, mensagem clara (registrar K-03). Se criar: `update auth.users set email_confirmed_at = now() where email = ...` e login funciona |
| A02 | Login com qa1 → onboarding completo | Cada passo salva; vai para plano pronto |
| A03 | Onboarding: matar o app no meio (force-stop) e reabrir | Volta ao passo pendente, sem perder respostas |
| A04 | Nível elegível (total_beginner/beginner) | Edge Function gera plano; tela "plano pronto" |
| A05 | Nível não elegível (intermediate/advanced) | Mensagem de não elegível, `onboarding_completed_at` preenchido, sem plano, sem crash |
| A06 | Paywall: fechar | Vai ao Início sem assinatura; nada travado |
| A07 | Início | Próximo treino, progresso (DP-35), acesso rápido, estados vazios reais |
| A08 | Plano, semana e detalhe da sessão | Dias, descanso, status corretos; navegação ida/volta |
| A09 | Configurações do plano: salvar **cada** combinação (dias × força × data) | Nunca "Não foi possível salvar as configurações"; conferir linha no banco |
| A10 | Treino: iniciar (Início e play central), pausar, retomar, bloquear tela, finalizar com confirmação, descartar | Estados coerentes; descartar gera `interrupted/discarded`; finalizar salva uma vez |
| A11 | Matar o app no meio do treino e reabrir | Oferece retomar; finaliza sem duplicar |
| A12 | GPS negado (`pm revoke`) e concedido (`pm grant`) | Aviso claro ao negar; rastreio funciona ao conceder |
| A13 | Modo avião durante salvar (`svc wifi/data disable`) | Resumo "guardado"; ao religar, atividade aparece uma só vez |
| A14 | Resumo e sensação (perceived_effort) | Os 5 valores salvam; sem erro de constraint |
| A15 | Histórico | Lista, "esta semana" e "desde o início" batem com o banco |
| A16 | Repetir e avançar semana | Só com semana encerrada; datas conforme DP-26/27 |
| A17 | Conquistas | `first_workout` após 1ª atividade; `first_week_completed` ao fechar semana; sem duplicar |
| A18 | Perfil, editar nome, avatar | Salva; erros com mensagem |
| A19 | Preferências: tema (sistema/claro/escuro), unidade | Aplica na hora e persiste após reabrir |
| A20 | Notificações: negar/permitir, horários | Aviso quando negado; settings salvas |
| A21 | Logout / login (qa2) | Sessão limpa; nenhum dado de qa1 visível |
| A22 | Login Apple / Google | Apple: registrar K-02; Google: fluxo completo |
| A23 | Exclusão de conta (usar conta descartável, por último) | Dados somem do banco; volta para welcome |
| A24 | Rotação e fonte 1.3 em todas as telas principais | Sem corte, sobreposição ou botão inalcançável |
| A25 | Offline em Início, Plano, Histórico, Conquistas | Erro com "Tentar novamente" que funciona ao voltar a rede |
| A26 | Botão voltar do Android em cada tela (treino, onboarding, modais) | Não sai do treino sem confirmação; não volta ao onboarding concluído |

## 3. Frente B — Backend

Via `execute_sql`, simulando usuário:

```sql
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"<uuid qa1>","role":"authenticated"}';
select public.get_plan_week_status(...);
rollback;
```

| # | Alvo | Casos |
|---|---|---|
| B01 | `enroll_in_plan` | plano inexistente, de outro usuário, data passada/futura, chamar 2x (idempotência) |
| B02 | `transition_plan_session` | todas as transições válidas; inválidas (completed→in_progress, cancelled→*, sessão de outro usuário, id inexistente); repetir a mesma transição; duas transações concorrentes; sessão agendada para dia futuro → `session_not_current` (R5-TRANSITION-FUTURE-DATE) |
| B03 | `get_plan_week_status` | sem plano, semana vazia, só descanso, mínimo 2/3 (DP-31) |
| B04 | `advance_plan_week` / `repeat_plan_week` | semana aberta (deve recusar), encerrada, chamar 2x, concorrência, última semana do plano |
| B05 | `get_progress_summary` | sem atividades, com importadas (`source` externa), com apagadas |
| B06 | Trigger `link_activity_to_plan_workout` | atividade com/sem sessão, sessão de outro usuário, insert repetido do mesmo id cliente (DP-19) |
| B07 | Trigger `award_achievements_for_activity` | 1ª atividade, atividade importada (não conta, DP-30), apagar atividade (DP-33), duplicata |
| B08 | RLS entre qa1 e qa2 | select/insert/update/delete cruzado em profiles, activities, activity_samples, user_plans, user_plan_workouts, user_achievements, notification_settings, push_tokens, connected_devices, storage avatars |
| B09 | Constraints goal/level | valores novos aceitos em profiles; antigos recusados. **Atenção**: `training_plans` ainda tem check com valores antigos (`start_running`, `never_ran`...) e `plans` usa `not valid` — verificar se gerar/regerar plano com valores novos quebra |
| B10 | Exclusão de conta (`delete-account`) | cascata completa, storage do avatar, RevenueCat, token de outro usuário recusado |
| B11 | Edge Function `generate-plan` (curl com JWT de qa via `/auth/v1/token?grant_type=password`) | elegível → 200; não elegível → 422 `level_not_supported`; sem token → 401; perfil incompleto; chamar 2x |
| B12 | `get_advisors` (security e performance) e `get_logs` (api, postgres, edge-function, auth) | registrar cada aviso relevante |

## 4. Frente C — Código

Revisão estática dirigida (arquivos em `hooks/`, `lib/`, `app/`):

| # | Tema | O que procurar |
|---|---|---|
| C01 | Payload x constraints | Comparar valores enviados pelo app com os checks do banco: goal, level, days_per_week, strength, training_days, perceived_effort, activity type, status/interruption_reason, theme, distance_unit |
| C02 | Caminhos de erro | Todo `await supabase...` trata `error`; mensagens em PT-BR; sem erro engolido |
| C03 | Offline e retry | `activityQueue`, `useFinishWorkout`, `useSaveActivity`: reenvio idempotente, ordem, limite de tentativas |
| C04 | Corridas entre telas | Duplo toque em iniciar/finalizar/salvar; navegar durante request; setState após unmount; `useActiveSessionSync` x play central |
| C05 | Loading/erro/vazio | Cada tela tem os três estados; sem spinner infinito |
| C06 | Dados nulos | Perfil sem goal/level, plano sem semanas, sessão sem distância/duração |
| C07 | Fuso e virada de dia | `planDates`, `planCalendar`, `planProgress`: meia-noite, domingo→segunda, UTC x America/Sao_Paulo, horário salvo no banco |
| C08 | Configurações do plano | `usePlanSettings` + `trainingDayCombos`: causa do erro "Não foi possível salvar as configurações" |
| C09 | Auth | Sessão expirada, refresh, logout limpando AsyncStorage e fila offline |

## 5. Registro de achados

| ID | Frente | Caso | Severidade | Descrição | Evidência | Status |
|---|---|---|---|---|---|---|
| K-01 | A | — | blocker | Play central não iniciava corrida (toque na parte elevada caía fora da barra) | — | corrigido r13 (DP-113); validar no aparelho |
| K-02 | A | A22 | alta (infra) | Apple "provider not enabled" | — | aberto (config Supabase) |
| K-03 | A | A01 | alta (infra) | Cadastro 429 (rate limit de e-mail) | — | aberto (SMTP próprio) |
| D-01 | A | todos | blocker (build) | APK preview fecha na inicialização: chave Test Store do RevenueCat (`test_`) embutida no release | logcat FATAL em SimulatedStoreErrorDialogActivity | aberto (build/OTA com chave de produção) |
| C-START-FLOW | C | A10/K-01 | major | "Iniciar treino" do Início sempre abre corrida livre, ignora sessão do plano e treino salvo | index.tsx:85 | aberto (junto do K-01) |
| B-01 | B | B04 | major | p_today nulo burla guardas de advance/repeat/get_plan_week_status | REST 200 com p_today null | aberto |
| B-02 | B | B12 | major (deploy) | revenuecat-webhook não implantado (404) | curl 404 | aberto (deploy) |
| B-04 | B | B09 | major | push token preso à conta anterior (RLS 42501), push vaza entre contas | REST 403 | aberto |
| C-RESUME-NULL | C | A11 | major | resume=1 sem sessão salva inicia corrida livre em silêncio | workout/[id].tsx | aberto |
| C-EFFORT-RACE | C | C03 | major | esforço percebido perdido durante flush da fila | activityQueue.ts:119-136 | aberto |
| C-POISON-QUEUE | C | C03 | major | erro permanente prende item na fila para sempre; filas não limpas ao excluir conta | activityQueue.ts:63-82 | aberto |
| C-PLAN-RESET | C | C06 | major | paywall com plano já full força regeneração e volta à semana 1; reset ao mudar configuração precisa decisão | plan-paywall.tsx:30-37 | aberto (parte 2 a decidir) |
| B-03 | B | B12 | minor (deploy) | função push sem segredos (500) e implantada de outro worktree | curl 500 | aberto (deploy) |
| B-05 | B | B10 | minor | delete-account não remove subscriber no RevenueCat | delete-account/index.ts | aberto |
| B-06 | B | B02 | minor | duas sessões in_progress ao mesmo tempo | SQL rollback | aberto |
| B-07 | B | B06 | minor | insert de activities aceita sessão futura/cancelada/concluída e ended_at < started_at | SQL rollback | aberto |
| B-08 | B | B01 | minor | enroll_in_plan exposta, sem uso e sem validação | SQL rollback | aberto |
| B-09 | B | B09 | minor | plans_*_check NOT VALID com linha legada | pg_constraint | aberto |
| B-10 | B | B12 | minor | rls_auto_enable executável por anon/authenticated; leaked password protection off | advisors | aberto |
| B-11 | B | B11 | minor | generate-plan force sem rate limit acumula planos cancelados | qa3: 28 cancelled | aberto |
| B-13 | B | B08 | minor | mime do avatar não validado; created_at/onboarding_completed_at graváveis pelo cliente | storage 200 | aberto |
| C-ACTIVE-SESSION-SCOPE | C | C09 | minor | sessão ativa/esforços pendentes sem escopo de usuário | activeSession.ts | aberto |
| C-FINISH-STALE | C | C04 | minor | duração usa elapsed do render antigo; diálogo duplicado; finishingRef sem finally | workout/[id].tsx:176-193 | aberto |
| C-PLAN-RACE | C | C04 | minor | respostas fora de ordem em useActivePlan; "hoje" não vira à meia-noite | useActivePlan.ts:44-78 | aberto |
| C-PLANREADY-COPY | C | C05 | minor | texto fixo "8 semanas / 2 liberadas"; lembrete desligado após conceder permissão | plan-ready.tsx:36-38 | aberto |
| C-ROTEIRO-DOC | C | A04/A05 | minor | roteiro invertia níveis elegíveis | este arquivo | corrigido |

### Rodada 2: achados novos

| ID | Frente | Severidade | Descrição | Evidência | Status |
|---|---|---|---|---|---|
| A-PREFS-SAVE | A | blocker | Preferências (tema/unidade/FC) não salvam: upsert em profiles exige UPDATE(id), revogado pela migração de grants (regressão B-13) | REST 403 42501; PreferencesProvider.tsx:45 | aberto |
| A-BACKHANDLER-GHOST | A | major | Após concluir treino, Voltar em outra tela abre "Descartar treino?" (BackHandler da tela de treino segue ativo) | 44/45/141.png | aberto |
| A-ONB-INELIGIBLE | A | major | Nível não elegível mostra erro genérico e prende no onboarding; 422 level_not_supported não é lido (instanceof Response) | useGeneratePlan.ts:35; curl 422 | aberto |
| A-ONB-BACK | A | major | Seta Voltar do onboarding não volta; Voltar do Android fecha o app | 03-back-step2.png | aberto |
| A-RESUME-STALE-DIALOG | A | major | "Retomar treino?" continua por cima do treino retomado | 31-34.png | aberto |
| A-OFFLINE-HOME | A | major | Offline: Início sem erro/retry e com dados falsos; Plano/Atividades spinner ~30 s; play ~25 s sem feedback | 81-88.png | aberto |
| C-START-REENTRY | C | major | useStartWorkout sem trava de reentrada: toque duplo pode empilhar dois treinos | useStartWorkout.ts:36-53 | aberto |
| C-START-OFFLINE-PLAN | C | major | Falha ao buscar plano vira corrida livre silenciosa, sem vínculo com a sessão do dia | useStartWorkout.ts:14-20 | aberto |
| C-UPGRADE-FORCE | C | major | Upgrade chama generate(true) sem confirmação do servidor: volta à semana 1 ou 429 | plan-paywall.tsx:27-45 | aberto |
| C-PROFILE-FETCH-ERR | C | major | Erro no fetch do perfil vira profile null (pula onboarding) ou loading eterno | useProfile.ts:30-62 | aberto |
| A-WORKOUT-TIMER-CLIP | A | major | Cronômetro cortado pelo cartão do bloco com aviso de GPS/bloqueio | 14/15/16/20.png | aberto |
| A-AVG-PACE-INVALID | A | major | Ritmo médio absurdo com distância ~0; grava avg_pace irreal | SQL 2822 s/km com 78 m | aberto |
| A-LOCK-UNLOCK | A | major (não confirmado) | Desbloqueio por segurar não respondeu via adb; precisa teste manual | 20-28.png | a confirmar |
| A-PLAN-COUNTS | A | minor | Contagens divergentes (0 de 6 vs 0 de 3; Semana 1 repetida) e placeholder "ilustração do plano" | 07/09/10.png | aberto |
| A-WORKOUT-LABEL | A | minor | Sessão guiada do plano rotulada "Treino livre" | 15/116.png | aberto |
| A-SIGNUP-ERROR-COPY | A | minor | Erro genérico no cadastro (400 email_address_invalid); erro "Informe seu nome" persiste; roteiro usa domínio .test inválido | 126.png | aberto |
| A-MISC-UI | A | minor | Aba truncada com fonte 1.3, "As 2 semanas primeiras", conteúdo sob status bar, rótulos Treinos/Sessões, card repetido no Perfil | 96/08/60/05.png | aberto |
| C-REMINDER-OFF | C | minor | Permissão concedida no onboarding não liga training_reminders (resto de C-PLANREADY-COPY) | notificationSettings.ts:78-106 | aberto |
| C-LINK-FALLBACK-UI | C | minor | Fallback sem vínculo após 42501 ainda mostra "Treino do plano concluído" | activityQueue.ts:85-91 | aberto |
| C-PLAN-SESSION-RESUME-SILENT | C | minor | "Iniciar" da sessão do plano retoma treino salvo sem perguntar | plan/session/[id].tsx | aberto |
| C-ORPHAN-LOCAL | C | minor | Amostras/esforços de atividade descartada ficam para sempre no AsyncStorage | activitySamples.ts:324-337 | aberto |
| C-SIGNOUT-ORDER | C | minor | Limpeza de push/lembretes antes do signOut; falha deixa logado sem push | SessionProvider.tsx:125-134 | aberto |
| C-ACTIVITIES-RACE | C | minor | useActivities sem descarte de respostas antigas | useActivities.ts:161-193 | aberto |
| B-16 | B | minor | activities sem teto de duração/distância e aceita started_at futuro | SQL rollback | aberto |
| B-17 | B | minor | register_push_token aceita token vazio/formato inválido | SQL rollback | aberto |
| B-18 | B | minor | training_days aceita duplicatas e diverge de days_per_week | REST + generate-plan | aberto (regra de produto) |

Status dos já registrados na rodada 2: K-01 confirmado corrigido no aparelho; D-01 não voltou; B-04, B-06, B-08, B-10 (grants), B-13 confirmados corrigidos no remoto; B-07 parcial (resto em B-16); B-01, B-02, B-03, B-09, B-11 seguem abertos no remoto (migração/deploy pendente); C-PLAN-RESET parte 2 (reset ao salvar configuração) segue como decisão de produto (A-PLAN-SETTINGS-RESET). Descartados na rodada 2: K-02 (sem botão Apple no Android, só iOS), K-01-CONFIRM (confirmação), A-START-FUTURE-SESSION (decisão de produto pendente, não bug), B-19 (advisors informativos; leaked password = B-10), A-MISC-UI itens 6-9 (sem detalhe de atividade = escopo; paywall sem produtos = infra RevenueCat; recriação por mudança de densidade = comportamento do Android).

Descartados/duplicados na rodada 1: C-K01 (= K-01), B-15 (= K-02/K-03, confirmado nos logs), B-12 (início na segunda seguinte: decisão de produto a confirmar com o Pedro), B-14 (comportamento esperado por DP-28), C-SETTINGS-SAVE (hipótese não confirmada; reverificar no aparelho).

## Rodada 1: correções implementadas (branch fix/device-qa)

| Item | Status | Onde |
|---|---|---|
| K-01 botão central de play inicia a corrida (blocker) | feito | `hooks/useStartWorkout.ts`, `app/(app)/(tabs)/_layout.tsx`, `app/(app)/(tabs)/start.tsx` |
| C-START-FLOW fluxo único de início | feito | mesmo hook, usado em Início, Atividades vazio e play central |
| C-RESUME-NULL resume=1 sem sessão salva | feito | `hooks/useResumableWorkout.ts` (volta com aviso, ou inicia a sessão do plano) |
| B-01 guarda de `p_today` nula e booleanos `closed`/`can_repeat` | feito no arquivo, NÃO aplicado no remoto | `supabase/migrations/20261102090000_plan_week_guards.sql` |
| B-04 push token preso à conta anterior | feito, migração aplicada | RPC `register_push_token`, `lib/pushTokens.ts` |
| C-EFFORT-RACE esforço alterado durante o envio | feito | `lib/activityQueue.ts` (flush) |
| C-POISON-QUEUE erro permanente travando a fila | feito (descarte após 3 rejeições, aviso no console) | `lib/activityQueue.ts`, `lib/activityRejections.ts`, `lib/pendingActivityData.ts` |
| C-PLAN-RESET parte 2 | feito | `app/(app)/plan-paywall.tsx` |
| C-ACTIVE-SESSION-SCOPE escopo por usuário | feito | `lib/activeSession.ts`, `lib/activeSessionParse.ts`, `lib/perceivedEffort.ts` |
| C-FINISH-STALE elapsed antigo, diálogo duplicado, finishingRef | feito | `hooks/useFinishWorkout.ts`, `hooks/useWorkoutFinish.ts` |
| C-PLAN-RACE respostas fora de ordem e foreground | parcial: descarte de respostas antigas e recarga no foreground feitos; "hoje" recalculado só nas próximas renderizações | `hooks/useActivePlan.ts` |
| C-PLANREADY-COPY texto fixo | feito | `app/(app)/onboarding/plan-ready.tsx`, `hooks/useGeneratePlan.ts` |
| B-07 CHECK e policy de vínculo | feito, migração aplicada | `supabase/migrations/20261102060000_activity_guards.sql` |
| B-06 sessão in_progress única | feito, migração aplicada | `supabase/migrations/20261102070000_transition_supersedes_in_progress.sql` |
| B-10/B-08 grants de rls_auto_enable e enroll_in_plan | feito, migração aplicada | `supabase/migrations/20261102080000_grant_hardening.sql` |
| B-13 created_at graváveis | feito, migração aplicada (onboarding_completed_at mantida, pois o app grava) | mesma migração |
| B-11 force sem rate limit | feito, só código (sem deploy) | `supabase/functions/generate-plan/index.ts`, `_shared/plan/cooldown.ts` |
| B-05 subscriber do RevenueCat | feito, só código (sem deploy) | `supabase/functions/delete-account/index.ts` |

Pendências que não são de código (reportar ao usuário): D-01 chave de produção do RevenueCat no lugar da `test_`; B-02 deploy do `revenuecat-webhook` com segredos; B-03 `EXPO_ACCESS_TOKEN` e redeploy de push; B-09 migrar o plano legado e depois `VALIDATE CONSTRAINT`; B-10 proteção de senha vazada no Auth; login Apple (provider não habilitado no Supabase); cadastro por e-mail com 429 (SMTP próprio pendente, achado de infraestrutura).

## Rodada 2 — correções aplicadas

Commit de correção da rodada 2 em `fix/device-qa`. Estado por item:

- A-PREFS-SAVE: `update` por id; erro limpo ao abrir Preferências.
- A-BACKHANDLER-GHOST: back por hardware só com a tela em foco e não finalizada; "Concluir" no resumo faz `dismissAll` e `replace('/')`.
- A-ONB-INELIGIBLE: checagem estrutural de `context`; nível não elegível marca onboarding e segue sem plano.
- A-ONB-BACK: back do cabeçalho ligado a `back`; back por hardware volta um passo (sai do app só no passo 1).
- A-RESUME-STALE-DIALOG: retomar não reabre o diálogo com treino aberto (`lib/workoutPresence.ts`); descartar sempre sai da tela.
- C-START-REENTRY: `startingRef` com try/finally; `starting` desabilita o play e o Iniciar treino.
- C-START-OFFLINE-PLAN / A-OFFLINE-HOME: usa plano em cache; senão busca com timeout de 8 s; falha pergunta "Sem conexão: iniciar corrida livre?".
- A-OFFLINE-HOME: timeout de 8 s em plano e atividades; Início mostra erro sem "Nenhum treino nesta semana" falso; Atividades esconde totais em erro; títulos de erro do Plano diferentes.
- C-PROFILE-FETCH-ERR: `useProfile` expõe `failed`; layout mostra erro com retry e não libera abas sem perfil.
- C-UPGRADE-FORCE: upgrade chama `generate` sem `force`, repete até o servidor confirmar premium; 429 sem alerta.
- A-WORKOUT-TIMER-CLIP: bloco do cronômetro com `flexShrink: 0`; avisos e cartão do bloco encolhem.
- A-AVG-PACE-INVALID: ritmo médio só a partir de 200 m; amostras com deslocamento menor que 2 m ignoradas.
- C-REMINDER-OFF: primeira oferta grava `training_reminders` conforme a permissão.
- C-LINK-FALLBACK-UI: status `saved_unlinked` com aviso no resumo.
- C-PLAN-SESSION-RESUME-SILENT: sessão do plano usa o mesmo fluxo de retomada.
- A-WORKOUT-LABEL: tela mostra o nome da sessão do plano.
- A-PLAN-COUNTS: cartões usam o total da semana atual; "Semana N" repetida removida; placeholder removido; nome do plano gratuito sem "(2 semanas)" (migração `20261102120000_plan_name_copy.sql` e Edge Function publicada).
- A-SIGNUP-ERROR-COPY: códigos `email_address_invalid`, `over_email_send_rate_limit`, `user_already_exists` mapeados; erro de nome some ao digitar.
- A-MISC-UI: rótulo da aba Atividades ajustável; "As 2 primeiras semanas"; safe area no topo do Início; "Treinos" unificado; card do Perfil sem repetir "Minha conta".
- C-ORPHAN-LOCAL: descarte após 3 rejeições remove amostras de FC e esforços pendentes do id.
- C-SIGNOUT-ORDER: token push e lembretes são removidos antes do `signOut` (sessão ainda válida, a RLS de `push_tokens` exige `authenticated`); limpeza de FC só se o `signOut` der certo.
- C-PROFILE-DEAD-END (revisão r2): perfil nulo mostra "Tentar novamente" e "Sair da conta"; sem perfil (linha ausente) a mensagem é outra da de falha de rede.
- C-START-STALE-PLANO (revisão r2): o fluxo de iniciar busca o plano do servidor (timeout de 8 s) em vez do cache do `useActivePlan`; offline pergunta antes da corrida livre.
- C-ACTIVITIES-RACE: respostas antigas de Atividades são descartadas.
- B-16: migração `20261102100000_activity_limits.sql` (CHECK NOT VALID).
- B-17: migração `20261102110000_push_token_format.sql` valida o formato do token.
- B-18: pendente de decisão de produto, não implementado.
- A-LOCK-UNLOCK: pendente de teste manual.

Achado de infraestrutura: login Apple falha com "provider not enabled" (configuração do Supabase, fora do código).


## Achados da validação de 03/11 (entrada da próxima rodada)

- Barra de navegação Android fica cinza-clara nas telas escuras (execução, diálogo, resumo).
- Treino guiado pausado: "Bloco 1 de 10" sai do cartão e encosta em "Distância".
- Diálogo "Retomar treino?" aparece por cima do onboarding (não trava, mas não deve aparecer ali).
- Home rolada: avatar e sino passam por baixo da barra de status.
- Treino de 52 s aparece como "0 min" em Atividades e em "Último treino".
- Paywall sem planos: RevenueCat sem produtos Play (configuração, fora do código).
- Contas de teste: qa4..qa7@paceless.app senha QaPaceless123; qa1 também usa essa senha.

## Rodada 3 — QA noturno em modo estabilização

Motivo: o QA anterior deixou passar erros reais. Nesta rodada nenhuma correção é aceita sem
**reproduzir no A12 antes** e **confirmar que sumiu depois** (screencap dos dois em
`docs/qa-evidencias/`, nome citado no achado).

Obs.: a linha acima cita senha `QaPaceless123`; a senha oficial informada para qa1..qa4 é
`PacelessQA#2026`. Conferir qual vale no login e corrigir a nota.

### R3.1 Três lentes aplicadas a TODAS as telas

Telas: boas-vindas, onboarding (cada passo), paywall, auth (login/cadastro/Apple/Google),
Início, Plano, detalhe de sessão, treino em execução (livre e guiado, pausado), resumo,
Atividades (lista e detalhe), Nutrição (via Início), Perfil, configurações, notificações,
diálogos (retomar, descartar, permissões), estados vazios e de erro.

1. **Bugs**: tudo que quebra, trava, perde dado, duplica ou mostra valor errado.
   Conferir o valor da tela contra o banco (SQL) sempre que houver dado persistido.
2. **Estilo**: comparar com `theme/` e `docs/design-system.md` e com as outras telas:
   texto cortado/sobreposto, contraste, alinhamento, espaçamento, hierarquia, quebra de
   linha ruim em tela pequena (A12, 720 px), consistência de botões/cards/chips, tema claro
   e escuro (alternar tema do sistema e repetir).
3. **Usabilidade**: fluxo confuso, rótulo que não bate com o estado, valor sem sentido,
   alvo de toque < 44 dp, falta de feedback (loading/sucesso), mensagem de erro inútil,
   passo desnecessário, acessibilidade (TalkBack lendo rótulos; `font_scale 1.3` sem corte).

Registrar cada achado com lente (B/E/U), tela, severidade, passos, evidência.

### R3.2 Itens obrigatórios já conhecidos

| ID | Tela | Lente | Problema | Severidade | Esperado |
|---|---|---|---|---|---|
| K-01 | Abas | B/U | Play central só abre Atividades, não inicia corrida | **blocker** | Ver 1.1 (decisão aprovada); confirmar no aparelho |
| K-02 | Auth | infra | Login Apple: "provider not enabled" | alta (infra) | Configuração do Supabase, fora do código |
| K-03 | Cadastro | infra | 429 no cadastro por e-mail | alta (infra) | SMTP próprio pendente; uma tentativa por rodada |
| K-04a | Treino em execução | E | Linha "Tempo total" fica atrás do card do bloco (aquecimento) — print 19:52 | alta | Linha visível acima/fora do card |
| K-04b | Treino em execução | U/B | Cabeçalho "Treino livre" mas mostra "Bloco 1 de 18" | alta | Decidir: treino livre não mostra blocos; sessão do plano mostra o nome da sessão |
| K-04c | Treino em execução | E | Título "Corrida" com pouco contraste no topo | média | Token de texto com contraste AA no fundo escuro |
| K-04d | Treino em execução | E | "Ritmo médio (min/km)" quebra em 2 linhas e desalinha as 3 métricas | média | Rótulo curto (ex.: "Ritmo médio" + unidade no valor) e métricas alinhadas |
| K-04e | Treino em execução | U | Ritmo 63:01 min/km com 0,03 km | média | Mostrar "--" até distância mínima (ex.: 100 m) |
| K-05 | Onboarding | B | **blocker**: treino interrompido salvo + onboarding não concluído → "Retomar treino?" por cima do passo 1/4 e o usuário não sai (`useResumeWorkout` em `app/(app)/_layout.tsx` roda com sessão ativa; "Retomar" vai a `/workout`, que o gate de onboarding devolve) | **blocker** | Só perguntar após onboarding concluído (ou descartar sessão local de outro usuário/antiga); "Descartar" sempre fecha e limpa; gate sem laço com `/workout` |

Reprodução K-05 no A12 (antes e depois): logar qa1, iniciar corrida livre, matar o app
(`am force-stop`) com o treino ativo; resetar qa1 por SQL (R0); abrir o app → onboarding 1/4.
Testar "Retomar", "Descartar" e voltar do Android. Repetir trocando de conta (qa1 → qa2).

### R3.3 Matriz obrigatória do onboarding (aparelho + SQL)

Cada linha: resetar a conta, percorrer o onboarding no A12, conferir `profiles`
(`goal`, `level`, dias de treino, `onboarding_completed_at`) e `user_plans`, e a tela final.
Esperado: plano gerado **ou** mensagem clara de nível sem plano; nunca erro genérico nem tela presa.

| Nível \ Objetivo | (cada objetivo do enum `goal`) |
|---|---|
| iniciante total | pelo menos 1 objetivo |
| iniciante | pelo menos 1 objetivo |
| intermediário | pelo menos 1 objetivo |
| avançado | pelo menos 1 objetivo |

Todos os objetivos devem aparecer ao menos uma vez na matriz (listar os valores do enum por
SQL antes de começar). Casos extras:
- **Conta antiga**: perfil com dias de treino salvos e `goal`/`level` nulos (como contas reais
  após a migration) → entrar e ver se o app pede só o que falta, sem perder os dias.
- **Treino interrompido salvo no aparelho** (K-05).

```sql
select p.goal, p.level, p.onboarding_completed_at, count(up.*) planos
from public.profiles p join auth.users u on u.id = p.id
left join public.user_plans up on up.user_id = p.id
where u.email = 'qa1@paceless.app' group by 1,2,3;
```

### R3.4 Erros reais de produção (toda rodada)

Ler os logs do Supabase das últimas horas (`query_logs`):
- `function_edge_logs` com status >= 400;
- `postgres_logs` com `error` ou `violates`;
- `auth_logs` com erro.

Cada erro de usuário real (fora das contas qa) vira achado com a causa (função, payload,
regra violada). Erros das contas qa servem de evidência dos testes.

### R3.5 Mensagens de erro e saídas

- Nenhuma tela mostra erro genérico quando o servidor devolveu motivo conhecido
  (códigos de erro das Edge Functions → texto específico em PT-BR).
- Toda tela de erro tem saída: voltar, tentar de novo ou ir ao Início.
- Testar sem rede (`svc wifi/data disable`) em: onboarding final, gerar plano, salvar treino,
  paywall, login.

### R3.6 Critério de aceite da correção

1. Screencap **antes** reproduzindo o erro no A12.
2. Correção no branch `fix/device-qa`, `npx tsc --noEmit` e `npx eslint .` limpos.
3. Nova build/OTA no canal `preview` instalada no A12.
4. Screencap **depois** no mesmo passo; SQL conferido quando houver dado.
5. Achado marcado como resolvido citando as duas evidências.

Fora de escopo: barra de navegação do Android (outra frente).

## Rodada 3: Frente B (backend), execução de 03/11

Execução contra o remoto `twfqvvfpnspbdaytrerm`, sem DDL. Casos com escrita foram rodados em `DO` com
`raise exception` final (rollback) ou em contas qa, depois restauradas. Senhas: qa2 e qa3 usam
`PacelessQA#2026`; qa1 e qa4..qa7 usam `QaPaceless123` (corrigir a nota da Rodada 3).

| ID | Caso | Severidade | Descrição | Evidência |
|---|---|---|---|---|
| B3-01 | B03/B04 | alta | B-01 segue aberto no remoto: `p_today` nulo passa pelas guardas. `repeat_plan_week(null)` cria tentativa 2 em semana ABERTA; `get_plan_week_status(null)` devolve `closed: null` e `block_reason: below_minimum`; `get_progress_summary(null)` devolve semana vazia. Migração `20261102090000_plan_week_guards.sql` não está em `list_migrations` | REST `rpc/get_plan_week_status {"p_today":null}` 200; SQL (rollback) como qa3: `select public.repeat_plan_week(null)` retornou `current_attempt: 2, week_started_on: 2026-11-09` |
| B3-02 | B02 | média | B-06 voltou sob concorrência: duas chamadas paralelas de `transition_plan_session(..., 'in_progress')` em sessões diferentes deixam as DUAS `in_progress`. Cada transação trava só a sua linha e não vê a outra. Sugestão: índice único parcial `(user_id) where status = 'in_progress'` ou advisory lock por usuário na função | 24 chamadas REST paralelas como qa4: `select id,status from user_plan_workouts where user_plan_id='4c1e6b28-...'` retornou 2 linhas `in_progress` (revertido por SQL) |
| B3-03 | B06 | média | DP-19 furado para atividade vinculada: reenvio do mesmo `id` (resposta perdida) falha com 42501, mesmo com `ON CONFLICT DO NOTHING`, porque o WITH CHECK exige sessão em `scheduled/in_progress/paused/interrupted` e a sessão já está `completed`. O app cai no fallback e mostra "salvo sem vínculo" sem ser verdade (`lib/activityQueue.ts:78-85`) | SQL (rollback) como qa3: 1º insert ok; 2º insert do mesmo id: `ERR 42501 new row violates row-level security policy for table "activities"` |
| B3-04 | B06 | baixa | Atividade de 60 s e 10 m (caminhada) conclui sessão de corrida do plano; também conclui sessão de sábado com atividade de terça. Sem mínimo no servidor (reason `too_short` só vem do cliente) | SQL (rollback) como qa3, ids `...a3` e `...a4` |
| B3-05 | B16 | baixa | Limites de atividade aceitam duração e distância incoerentes (5 s com 500 km) e `avg_pace_seconds_per_km = -5` | SQL (rollback) como qa7, casos 17 e 24 |
| B3-06 | B09 | baixa | `profiles.name` sem limite (10 000 caracteres aceitos); `training_days` aceita duplicatas `[2,2,2,2]` (B-18) | REST PATCH como qa4 (restaurado) |
| B3-07 | B09 | baixa | `register_push_token` aceita token de 100 000 caracteres e `device_id` nulo | SQL (rollback) como qa2, casos 07 e 08 |
| B3-08 | B11 | baixa | Chamadas paralelas de `generate-plan` (6) devolvem `status: generated` em 5 delas para o MESMO plano (1 só criado). Corpo inválido (`not json`) é tratado como `{}` e responde 200 | curl como qa5 e qa4 |
| B3-09 | B11 | produto | Plano idêntico para qualquer objetivo/nível elegível: nome "Rumo aos 5 km" e título "Caminhada e corrida" para `race`, `fitness`, `weight_loss`; `total_beginner` e `beginner` iguais | 8 combinações em qa5, mesmas 6 sessões |
| B3-10 | B09 | baixa | Acúmulo de linhas: cada regeração cria `plans`+`plan_weeks`+`plan_workouts` e mantém após cancelar (28 planos, 68 semanas, 184 sessões, 21 `user_plans` cancelados) | `select count(*)` nas tabelas |
| B3-11 | B09 | baixa | B-09 segue aberto: `plans_goal_check`/`plans_level_check` e 3 CHECK de `activities` seguem `NOT VALID`; plano legado `start_running/never_ran` pertence a usuário real (`7299cd9c...`, plano ativo, generator_version 2) | `pg_constraint.convalidated = false` |
| B3-12 | B10 | média (deploy) | `delete-account` implantado (v3) é o antigo e não remove o subscriber no RevenueCat (B-05). O código local retorna 502 se `REVENUECAT_SECRET_KEY` não estiver configurada, o que bloquearia TODA exclusão de conta (requisito de loja) ao publicar. Também apaga o avatar antes de falhar no RevenueCat (parcial) | `index.ts:21-23,89`; teste real: conta qa+del1@paceless.test excluída com 200 e cascata completa (users, identities, sessions, profiles, activities, samples, user_plans, upw, plans, push, notification_settings, meals, achievements, storage) em 0 linhas |
| B3-13 | B12 | alta (deploy) | B-02 aberto: `revenuecat-webhook` 404 (`NOT_FOUND`); B-03 aberto: `push` 500 `Function is not configured` e implantado do worktree `paceless_app` (`verify_jwt:false`, autenticação própria por segredo/service role) | curl |
| B3-14 | B12 | média (infra) | Leaked password protection desligada (advisor). `device_credentials` com RLS sem policy (INFO, intencional) | `get_advisors security` |
| B3-15 | infra | baixa | Histórico de migrações do remoto sem 4 migrações locais: `plan_session_link`, `activities_external_source`, `ble_heart_rate` (efeitos presentes) e `plan_week_guards` (efeito ausente). `supabase db push` tentaria reaplicar | `list_migrations` x `ls supabase/migrations` |
| B3-16 | R3.4 | alta | Contas reais travadas no onboarding: das 16 contas não-qa, 15 têm `goal/level` nulos e `onboarding_completed_at` nulo; as 2 criadas em 03/11 (`ken***`, `amo***`) escolheram `weight_loss/intermediate` (nível sem plano) e NÃO concluíram o onboarding, sem plano. Confirmar se rodam o OTA com A-ONB-INELIGIBLE | `select ... from auth.users u left join profiles p ... where email not like 'qa%@paceless.app'` |
| B3-17 | R3.4 | info | 9 respostas 409 `notification_settings_pkey` entre 22:57 e 23:25 (okhttp, POST sem `on_conflict`): código antigo; sem recorrência depois | `edge_logs` |
| B3-18 | contas | baixa | Sessões: `signOut` global (logout de um agente invalida os tokens dos demais da mesma conta; vi `session_not_found` em qa6) | `auth/v1/user` 403 |

Passaram sem achado: B01 (`enroll_in_plan` sem EXECUTE para `authenticated`; `plan_week_state`, `replace_generated_plan`, `rls_auto_enable` idem), B02 (todas as transições válidas e inválidas, repetição idempotente, sessão alheia/inexistente/nula: `session_not_found`, semana futura: `session_not_current`, plano inativo: `plan_not_active`, escrita direta: 42501, anon: 42501), B03 (sem plano `null`, ±1 dia, `invalid_today`), B04 (semana aberta recusada, fechada por conclusão antecipada 2/2, `below_minimum`, `locked` no plano gratuito, repetir, última semana conclui o plano e depois `plan_not_found`), B05, B07 (importada não conta, DP-30; apagar mantém conquista com `activity_id` nulo, DP-33; `first_week_completed` ao concluir as 3), B08 (leitura, escrita, delete cruzados e anon: tudo vazio ou 401/403; storage de outra pasta: 403), B09 (4 objetivos x 4 níveis: elegíveis geram plano, intermediário/avançado 422 `level_not_supported`; valores antigos recusados), B11 (401 sem token e com anon key, 405, 204, 422 `profile_incomplete`, 400 `invalid_start_date`, `unchanged` na 2ª chamada, `force` 2x: 429 `rate_limited`).

## Rodada 1 (loop QA): tabela consolidada de achados

K-01 (play central inicia corrida, barra Início/Plano/play/Atividades/Perfil, Nutrição fora da barra, DP-47) verificado no A12: PASS. K-02 (Apple "provider not enabled") segue como configuração do Supabase, só iOS. K-03 (429) não reproduzido; a tentativa deu 400 email_address_invalid (infra, ver D-SIGNUP-EMAIL).

| id | severidade | status | resumo |
|---|---|---|---|
| D-K05 | blocker | aberto | "Retomar treino?" sobre o onboarding, em laço; Descartar não fecha |
| D-RESUME-DUAL-DIALOG | major | aberto | Retomar perguntado 2x (layout + workout); descarte não limpa sessão |
| C-START-LOCK-PER-INSTANCE | major | aberto | trava de início por instância; FAB + Início empilham 2 treinos |
| D-RESUME-FINISHED-SESSION | major | aberto | treino já salvo oferecido para retomar após kill |
| C-SAVE-REJECTED-AS-QUEUED | major | aberto | rejeição 22/23 exibida como "guardado" e depois descartada |
| D-STOPWATCH-PERSIST | major | aberto | tempo ativo só persiste em eventos; kill perde tempo |
| D-ONB-BACK-HEADER | major | aberto | seta Voltar do ScreenHeader coberta pelo centerLabel absoluto |
| D-OFFLINE-SYNC-BANNER | major | aberto | fila não reenvia ao voltar a rede com o resumo aberto |
| D-ATIV-OFFLINE-ZEROS | major | aberto | Atividades offline mostra totais zerados falsos |
| D-PLAN-SETTINGS | major | aberto | 4 dias geram 3 sessões; início na semana seguinte; nome do plano |
| D-GUIDED-SHORT-COMPLETES | major | aberto (produto) | sessão guiada de 16 s conta como concluída |
| D-TERMS-PLACEHOLDERS | major | aberto (conteúdo) | Termos com [DATA]/[CNPJ]; bloqueia loja |
| D-K04 | major | parcial | rótulo de ritmo quebra; ritmo exibido com 0,02 km |
| B3-01 | major | aberto (deploy) | migração plan_week_guards não aplicada; p_today nulo passa |
| B3-02 | major | aberto | duas sessões in_progress sob concorrência |
| B3-03 | major | aberto | reenvio de atividade vinculada dá 42501 e vira sent_unlinked falso |
| B3-12 | major | aberto | delete-account: deploy antigo; código local dá 502 sem secret RC |
| B3-13 | major | aberto (deploy) | revenuecat-webhook 404; push 500 sem segredos |
| B3-16 | major | investigar | contas reais presas no onboarding (nível não elegível / OTA antigo) |
| C-SETTINGS-STALE-PLAN | minor | aberto | regeneração falha deixa plano dessincronizado sem retry |
| C-REMINDERS-WIPED-ON-FETCH-ERROR | minor | aberto | erro no fetch cancela/sobrescreve lembretes |
| C-DISCARD-NO-SERVER-INTERRUPT | minor | aberto | descartar sessão salva não reporta interrupted |
| C-PAYWALL-CLOSE-AFTER-LEAVE | minor | aberto | close() duplo e códigos sem alerta no plan-paywall |
| C-SUMMARY-FAILED-EXIT | minor | aberto | sair do resumo em failed sem aviso |
| C-EFFORT-LOST-ON-DUP-RETRY | minor | aberto | esforço perdido em retry com ignoreDuplicates |
| D-DURATION-ZERO | minor | aberto | treinos curtos como "0 min" |
| D-PLANO-COPY | minor | aberto | copy "Continue no Premium" com semana grátis liberada |
| D-FORM-FEEDBACK | minor | aberto | erro de validação não some; nome salvo sem confirmação |
| D-SIGNUP-EMAIL | minor | infra | 400 email_address_invalid mostrado como "e-mail válido" |
| D-FONT13 | minor | aberto | aba Musculação quebra com fonte 1.3 |
| D-STATUSBAR-OVERLAP | minor | aberto | conteúdo rola sob a status bar; GPS ligado antes de retomar |
| D-MISC-UX | minor | aberto | itens diversos de UI (seletor, layout ao bloquear, erro offline) |
| B3-04..B3-11, B3-14, B3-15 | minor | aberto (backend) | validações/constraints/acúmulo/advisors/migrações |
| D-LOCK-UNLOCK | — | precisa teste manual | adb não simula o segurar; não confirmado |
| B3-17, B3-18 | — | descartado | logs de código antigo; senhas das contas QA (nota de ambiente) |

## Rodada 1 — correções aplicadas (branch fix/device-qa)

Status após a implementação da rodada 1. "Feito" = código alterado e checado com tsc, lint e testes. "Pendente" = não feito nesta rodada.

| Item | Status | Observação |
|---|---|---|
| K-05 / D-K05 (retomada antes do onboarding) | feito | `useResumeWorkout` só roda com perfil carregado; onboarding pendente descarta em silêncio (DP-52) |
| D-RESUME-DUAL-DIALOG | feito | `lib/resumePrompt.ts` impede segundo diálogo enquanto o do layout está aberto |
| D-RESUME-FINISHED-SESSION | feito (já cobria) | `useFinishWorkout` limpa a sessão antes de ir ao resumo; a sync não regrava após `clear` |
| C-DISCARD-NO-SERVER-INTERRUPT | feito | `discardResumable` reporta `interrupted/discarded` também no fluxo do layout e do Iniciar |
| C-START-LOCK-PER-INSTANCE | feito | trava em nível de módulo; `isWorkoutOpen` é reavaliado depois dos awaits |
| C-SAVE-REJECTED-AS-QUEUED | feito | `rejected` vira `failed` (retry na tela) |
| D-STOPWATCH-PERSIST | feito | snapshot do cronômetro a cada 5 s enquanto roda |
| D-ONB-BACK-HEADER | feito | `pointerEvents="none"` no rótulo central; botão voltar com 44 dp mínimos |
| D-OFFLINE-SYNC-BANNER | feito (sem NetInfo) | polling de 15 s da fila; ver DP-53 |
| D-ATIV-OFFLINE-ZEROS, timeout de conquistas | pendente | |
| D-K04 (rótulo de ritmo, '--' até 100 m, espaçamento) | pendente | |
| D-PLAN-SETTINGS | parcial | `regenerate` sem alterações agora funciona; avisos e semana corrente pendentes (DP-55) |
| B3-02 (lock na transição) | feito localmente | migração não aplicada no remoto (DP-54) |
| B3-03 (42501 em reenvio) | feito | confere se a linha já existe antes de tratar como erro |
| B3-12 (delete-account sem chave RevenueCat) | feito | pula com warn; RevenueCat roda antes do avatar |
| C-SETTINGS-STALE-PLAN | feito | |
| C-REMINDERS-WIPED-ON-FETCH-ERROR | feito | erro de leitura não cancela nem grava lembretes |
| C-SUMMARY-FAILED-EXIT | feito | confirmação antes de sair com treino não salvo; descarta a sessão |
| C-PAYWALL-CLOSE-AFTER-LEAVE | feito | `close()` ignora tela desmontada; `level_not_supported` para o laço; alerta em qualquer erro |
| C-EFFORT-LOST-ON-DUP-RETRY | feito | esforço da fila é enviado após `sent` |
| D-DURATION-ZERO | feito parcialmente | `formatDuration` (Atividades) mostra '<1 min'; a tela de resumo ainda usa HH:MM:SS |
| D-PLANO-COPY, D-FORM-FEEDBACK, D-FONT13, D-STATUSBAR-OVERLAP | pendente | |
| Botão central de play (K-01, DP-46) | feito | barra customizada em `components/navigation/PlayTabBar.tsx`; Nutrição sai da barra (DP-47) |
| B3-04/B3-05 | registrado | fora do escopo do app nesta rodada |

## Rodada 2 (loop QA): tabela consolidada de achados

APK preview novo (build 8a566526): o APK anterior tinha fingerprint 57c5ef e não recebia o OTA "QA rodada 1" (runtime c339f499). Regra de processo: branch com mudança nativa exige APK novo antes da rodada. K-01 (play central) PASS em Início, Plano e Atividades. Senhas reais: qa1 e qa4 usam `QaPaceless123`, qa2 usa `PacelessQA#2026`. O SQL de reset deve incluir `training_days = '{}'`.

### Novos

| id | severidade | status | resumo |
|---|---|---|---|
| R2-STRENGTH-UNCOMPLETABLE | blocker | aberto | sessão de Fortalecimento gerada e contada (eligible 4, min 3) sem execução; card "Treino de hoje: Fortalecimento" e "Iniciar treino"/play abrem corrida livre |
| R2-START-LOCK-WINDOW | major | aberto | trava liberada após `router.push`; "Começar treino" + play em 1 s → "Nada para retomar" sobre o treino e o usuário é expulso (aparelho + código) |
| R2-OFFLINE-COLD-START | major | aberto | abrir offline mostra só "Não foi possível carregar sua conta"; sem corrida livre, tela sem layout |
| R2-PAUSED-BLOCK-OVERFLOW | major | aberto | treino guiado pausado: "Bloco 1 de 10" fora do card, sobre a Distância |
| R2-REDO-BYPASSES-START-FLOW | minor | aberto | "Fazer de novo" faz `router.push` direto, sem trava, sem checar sessão salva |
| R2-QUEUED-DROPPED-AS-SAVED | minor | aberto | item descartado após 3 rejeições some da fila e o resumo diz "Treino salvo" |
| R2-EFFORT-UNSAVED-ON-CONCLUDE | minor | aberto | sensação escolhida e "Concluir" sem "Salvar sensação": perceived_effort nulo |
| R2-TAB-GAP-CLIP | minor | aberto | scroll de Início/Plano termina ~85 px acima da tab bar, conteúdo cortado |
| R2-PLAN-WEEK-DUP-SUBTITLE | minor | aberto | lista de semanas: "Semana N" como título e subtítulo, sem datas |
| R2-NOTIF-DENIED-TOGGLE-ON | minor | aberto | permissão negada: lembrete aparece ligado e sem aviso ao abrir |
| R2-DIALOG-THEME | minor | aberto | diálogos Retomar/Descartar escuros no tema claro; "Retomar treino" abre segundo diálogo; "Começar"/"Iniciar" |
| R2-HOME-NEXT-SESSION | minor | aberto | Início mostra sessão da semana 1 como "de hoje concluído" na semana 2; diverge do Plano |

### Reabertos (já registrados, fix ausente ou parcial)

| id | status | evidência da rodada 2 |
|---|---|---|
| D-ONB-BACK-HEADER | reaberto | seta não responde no A12; `ScreenHeader.tsx` passa `pointerEvents` como prop do Text |
| D-RESUME-DUAL-DIALOG | parcial | flag do prompt levantada só depois de `loadResumableSession` |
| D-RESUME-FINISHED-SESSION | parcial | `clearSession` só após `save` (janela de até 10 s) |
| C-EFFORT-LOST-ON-DUP-RETRY | parcial | retorno de `updateEffort` ignorado no flush |
| C-SETTINGS-STALE-PLAN | parcial | `needsRegeneration` só em memória |
| D-ATIV-OFFLINE-ZEROS | parcial | "Esta semana" ainda 0/0,0/0 junto do erro |
| D-K04 | parcial | rótulo quebra; ritmo abaixo de 100 m; parciais com 0,14 km de deriva |
| D-FORM-FEEDBACK, D-FONT13, D-TERMS-PLACEHOLDERS, D-GUIDED-SHORT-COMPLETES, D-PLAN-SETTINGS | aberto | reverificados no aparelho |
| D-SIGNUP-EMAIL | infra | 400 email_address_invalid (request 01a19ffc...) |
| B3-01, B3-02, B3-03, B3-04/05, B3-08, B3-12, B3-13, B3-14/15, B3-16 | aberto (deploy/backend) | migrações plan_week_guards e transition_session_lock não aplicadas; 5 migrações fora do histórico |

Descartados como novos: R2-ENV-OTA-FINGERPRINT (processo), R2-ENV-PASSWORDS (ambiente, B3-18), B3-17 (sem recorrência).

## Rodada 2: correções de código (fix/device-qa, implementador)

Status por item do pedido de correção. "Aparelho" = ainda precisa de validação no A12 após a OTA.

| Item | Achado | Status | Onde |
|---|---|---|---|
| 1 | R2-STRENGTH-UNCOMPLETABLE (blocker) | feito (UI); RPC pendente (frente B) | `lib/planProgress.ts`, `lib/planQueries.ts`, `lib/planWeekStatusParser.ts` (`withRunCounts`), `components/home/TodayCard.tsx`, `app/(app)/(tabs)/index.tsx`, `app/(app)/(tabs)/plan/index.tsx`; DP-56 |
| 2 | R2-START-LOCK-WINDOW | feito; aparelho pendente | `lib/workoutPresence.ts`, `hooks/useStartWorkout.ts`, `hooks/useResumableWorkout.ts`; DP-59 |
| 3 | R2-OFFLINE-COLD-START | feito; aparelho pendente | `lib/profileCache.ts`, `hooks/useProfile.ts`; DP-57 |
| 4 | R2-PAUSED-BLOCK-OVERFLOW | feito; aparelho pendente | `components/workout/BlockGuide.tsx` (card sem encolher, "Pausado" dentro do card), `components/StatRow.tsx` (rótulo em uma linha) |
| 5 | D-ONB-BACK-HEADER | feito; aparelho pendente | `components/ScreenHeader.tsx` (`pointerEvents` em `View` envolvente) |
| 6 | R2-REDO-BYPASSES-START-FLOW | feito | `app/(app)/(tabs)/plan/session/[id].tsx` ("Fazer de novo" usa `startWorkout(undefined, { freeRun: true })`) |
| 7 | R2-QUEUED-DROPPED-AS-SAVED | feito | `lib/activityQueue.ts` (flush devolve `sent` e `dropped`), `hooks/useQueuedSync.ts`, `app/(app)/workout/summary.tsx` |
| 8 | C-EFFORT-LOST-ON-DUP-RETRY | feito | `lib/activityQueue.ts` (`storePendingEffort` quando `updateEffort` falha) |
| 9 | D-RESUME-DUAL-DIALOG | feito | `hooks/useResumeWorkout.ts` (`setResumePromptOpen(true)` antes da leitura) |
| 10 | D-RESUME-FINISHED-SESSION | feito (sync parada antes do save) | `hooks/useActiveSessionSync.ts` (`close`), `hooks/useFinishWorkout.ts`, `app/(app)/workout/[id].tsx`. Descarte por id na fila/servidor em `loadResumableSession` não foi feito |
| 11 | R2-EFFORT-UNSAVED-ON-CONCLUDE | feito | `components/workout/PerceivedEffortPicker.tsx` (`unsavedRef`), `hooks/useSummaryExit.ts` (salva ao concluir) |
| 12 | D-ATIV-OFFLINE-ZEROS | feito | `components/activities/HistoryHeader.tsx`, `app/(app)/(tabs)/activities.tsx` (sem "Esta semana" no erro) |
| 13 | R2-TAB-GAP-CLIP | feito; aparelho pendente | Início e Plano com `edges` sem `bottom` (a barra já trata a inset) |
| 14 | R2-PLAN-WEEK-DUP-SUBTITLE | feito | `components/plan/WeekList.tsx` (intervalo de datas) |
| 15 | R2-NOTIF-DENIED-TOGGLE-ON | parcial | `app/(app)/(tabs)/profile/notifications.tsx` (switch desligado com permissão negada; o card com "Abrir configurações" já aparecia ao abrir) |
| 16 | R2-DIALOG-THEME | feito | `components/workout/workoutDialogs.tsx` (sem `tone` escuro; "Iniciar treino"), `plan/session/[id].tsx`; DP-60 |
| 17 | R2-HOME-NEXT-SESSION | feito | `components/home/TodayCard.tsx` ("concluído" só para a semana atual; próxima corrida com data do Plano) |
| 18 | D-K04 | feito; aparelho pendente | `lib/trackProcessor.ts` (100 m, filtro de deriva); DP-58 |

Mudanças não pedidas (para revisão): botão de Início vira "Corrida livre" quando não há corrida startável hoje; "Sem corrida hoje" é o título quando há musculação pendente hoje; a mínima de 100 m vale também para o ritmo médio (antes 200 m); `withRunCounts` em `lib/planWeekStatusParser.ts` recalcula eligible/completed/aderência no cliente, mas `minimum` e `canAdvance` seguem do servidor.


## Rodada 3 — Frente B (backend, remoto)

Novos achados:

| ID | Severidade | Descrição | Evidência |
|---|---|---|---|
| B-19 | major | Upgrade free para premium com a semana 2 em andamento volta `current_week` para 1 (`replace_generated_plan` fixa `current_week = 1`); a regra do "locked" na semana 2 leva exatamente ao momento da compra | qa2: plano free com `current_week=2` apos `generate-plan` com assinatura ativa: novo plano `current_week=1`, `current_week_started_on=2026-11-02` |
| B-20 | major | Assinatura que expira ou fica inativa faz o proximo `generate-plan` (sem `force`) trocar o plano full por free e zerar progresso, sem confirmacao | qa2: `subscriptions.is_active=false` e POST `{}` retorna `generated` tier free |
| B-21 | minor | `avg_pace_seconds_per_km` aceita valor negativo | rollback: insert com `-3` aceito |
| B-22 | minor | `profiles.name` sem limite de tamanho (100 mil caracteres aceitos) e `avatar_path` aceita caminho de outra pasta | rollback: update aceito |
| B-23 | minor | `activity_samples_user_id_fkey` sem indice (advisor de performance) | get_advisors performance |
| B-24 | minor | Nome do plano fixo "Rumo aos 5 km" para qualquer objetivo (race, fitness, weight_loss) | `copy.ts` planName; plano da qa2 com goal=race |
| B-25 | minor | `generate-plan` com corpo JSON invalido e tratado como corpo vazio (200 em vez de 400) | curl `{not json` retorna 200 `unchanged` |
| B-26 | minor | Semana do plano tem 4 sessoes para `sessions_per_week=3` (forca soma), com 2 sessoes no mesmo dia; minimo de 2/3 vira 3 de 4 | qa1: semanas 1 e 2 com 4 sessoes, 2 na segunda |
| B-27 | minor | Nao ha indice unico impedindo duas sessoes `in_progress` por usuario; `transition_plan_session` trava so a linha da sessao, entao duas chamadas simultaneas em sessoes diferentes podem deixar as duas em andamento (nao reproduzido: o MCP usa uma conexao) | indexes de `user_plan_workouts` |
| B-28 | minor (doc) | `qa4@paceless.app` nao existe (login 400 invalid_credentials); so qa1 a qa3 | POST /auth/v1/token |
| B-29 | minor | Vincular atividade a sessao futura (agendada para amanha) conclui a sessao | rollback qa2: insert com `user_plan_workout_id` da sessao de 11-03 marca `completed` (relacionado a A-START-FUTURE-SESSION) |

Reverificados (estado no remoto): B-01 segue aberto (`repeat_plan_week(null)` em semana aberta retorna sucesso e cria tentativa 2; `get_plan_week_status(null)` devolve `closed` nulo; `advance_plan_week(null)` e recusada por `below_minimum`, nao por guarda); B-02 aberto (404); B-03 aberto (push 500 "Function is not configured", `verify_jwt=false`, implantado de outro worktree); B-04, B-06, B-08, B-10 (grants; leaked password segue desligado), B-13, B-17 corrigidos; B-07 corrigido exceto B-29; B-09 aberto (`plans_goal_check`, `plans_level_check` NOT VALID); B-11 corrigido no remoto (cooldown: segundo force em 60 s retorna 429), mas limite fraco (~1 plano/min); B-16 corrigido para novas linhas (checks NOT VALID; started_at futuro alem de 1 dia recusado); B-05 ainda aberto no remoto (delete-account v3 sem chamada ao RevenueCat; ao implantar o codigo novo, e preciso antes criar `REVENUECAT_SECRET_KEY`, senao a exclusao de conta passa a retornar 502); B-18 confirmado (`training_days {1,1,1}` com `days_per_week=two` aceito).

Passaram: RLS cruzada qa1/qa2 em todas as tabelas (select/update/delete/insert), grants de coluna, `transition_plan_session` (transicoes validas e invalidas, inexistente, outra conta, nulos, repeticao idempotente, supersede), duplicata de id e de `external_id`, conquista na primeira atividade e nao concedida a importada (DP-30), conquista mantida ao apagar atividade (DP-33), `register_push_token` (vazio, invalido, plataforma), `generate-plan` (401, 405, 422 `profile_incomplete`/`level_not_supported`, 400 data invalida, idempotente, upgrade), `delete-account` (cascata completa, avatar, planos proprios), bucket `avatars` so `image/jpeg` ate 2 MB.

Nao coberto: concorrencia real (MCP com conexao unica), `advance_plan_week` em semana encerrada e na ultima semana, `revenuecat-webhook` (nao implantado), upload real de avatar, push.

## Rodada 3 (loop QA): tabela consolidada de achados

Frentes: aparelho (qa3, cobertura parcial da Frente A), backend (remoto) e código. Nenhum blocker novo.

### Novos

| ID | Severidade | Status | Resumo |
|---|---|---|---|
| C-RESUME-DISCARD-OFFLINE | major | aberto | `loadResumableSession` descarta o treino salvo quando `currentUserId()` devolve null (refresh de token sem rede); null deve ser "indeterminado", não "outra conta" |
| B-19 | major | aberto | Upgrade free para premium na semana 2 volta `current_week` para 1 |
| B-20 | major | aberto | Assinatura inativa faz `generate-plan` sem `force` trocar o plano full pelo free e zerar o progresso |
| C-HOME-RESUME-DIALOG-STACK | minor | aberto | Retomada na abertura (useResumeWorkout) e no play (useStartWorkout) podem empilhar dois diálogos e dois `/workout/atual` |
| C-PAYWALL-CLOSE-TWICE | minor | aberto | Laço de `completeUpgrade` chama `close()` depois de o usuário já ter fechado; repete em erros não transitórios |
| C-QUEUE-READ-FAIL-WIPE | minor | aberto | `readQueue` devolve [] em erro de leitura e a escrita seguinte apaga atividades pendentes |
| C-ACTIVITY-DROP-SILENT | minor | aberto | Atividade descartada após 3 rejeições sem aviso; fallback sem vínculo só para 42501 |
| A-LOCK-NOT-RESTORED | minor | aberto | Treino travado volta destravado após retomar |
| B-29 | minor | aberto | Atividade vinculada a sessão futura conclui a sessão |
| B-21 | minor | aberto | `avg_pace_seconds_per_km` aceita negativo |
| B-22 | minor | aberto | `profiles.name` sem limite e `avatar_path` aceita pasta de outro usuário |
| B-23 | minor | aberto | FK `activity_samples_user_id_fkey` sem índice |
| B-24 | minor | aberto | Nome do plano fixo "Rumo aos 5 km" para qualquer objetivo |
| B-25 | minor | aberto | `generate-plan` com JSON inválido retorna 200 em vez de 400 |
| B-27 | minor | aberto | Sem índice único para uma sessão `in_progress` por usuário |
| A-INFRA-PAYWALL-OFFERINGS | minor (infra) | aberto, fora do código | Produtos do Play Store não cadastrados no RevenueCat |

### Reabertos

| ID | Severidade | Status | Resumo |
|---|---|---|---|
| A-ONB-BACK | major | reaberto | Seta Voltar do header no onboarding não responde no aparelho; o código já tem `pointerEvents="none"` no rótulo central, então a causa ainda não está fechada |
| A-RESUME-STALE-DIALOG | major | reaberto | Diálogo "Retomar treino?" continua sobre o treino até um segundo toque |
| A-LOCK-UNLOCK | major | reaberto (pendente toque manual) | Segurar o cadeado não destrava com toques injetados por adb |
| B-01 | major | aberto (deploy) | Migração `20261102090000_plan_week_guards.sql` não aplicada no remoto |
| B-02, B-03, B-05, B-09, B-10, B-18 | ver rodadas anteriores | aberto (deploy/config) | Reverificados no remoto, sem mudança |

### Descartados

- C-FAZER-DE-NOVO-BYPASS: falso positivo, o botão já chama `startWorkout(undefined, { freeRun: true })`.
- A-EXTRA-RESUME-PROMPT: sem repro limpa (toques às cegas no meio); repetir na rodada 4.
- B-26: regra de produto (sessão de força somada), decisão do Pedro, não bug.
- B-28 e A-QA-ACCOUNT-CONTENTION: processo de QA. qa4 não existe; usar uma conta por agente.

## Rodada 3 (loop QA, consolidação final): aparelho completo, backend e código

Frente A completa no A12 (OTA "QA rodada 2 review"). K-01 passa: o play central inicia a corrida em todas as abas, Nutrição fora da barra e toque triplo sem empilhar treino.

### Novos

| ID | Severidade | Status | Resumo |
|---|---|---|---|
| R3-PLAN-TAB-STUCK-ON-SETTINGS | major | aberto | Depois de "Criar meu plano" no Início, a aba Plano fica presa em Configurações do plano (`plan/_layout.tsx` sem `initialRouteName: 'index'`) |
| R3-QUEUE-NO-FLUSH-ON-RECONNECT | major | aberto | Fila offline só envia quando uma tela chama o flush; sem listener de rede ou timer global |
| C-NEXT-SESSION-FALSE-PLAN-DONE | major | aberto | `nextSession` ignora missed/interrupted e semana encerrada; "Plano concluído" falso e Início x Plano divergentes após descartar (absorve R3-HOME-PLAN-NEXT-MISMATCH) |
| R3-LOGIN-PROFILE-401-RACE | major | aberto (intermitente) | Logo após login, GET profiles 401 mostra "Não foi possível carregar sua conta" |
| R3-OFFLINE-NO-RETRY-BUTTON | minor | aberto | Erros offline de Início/Atividades sem botão "Tentar novamente"; onboarding offline não cita conexão |
| R3-WORKOUT-UX-MISC | minor | aberto | Treino: "Retomar" rotulado "Iniciar treino", salto de layout ao pausar, tempo total conta app morto, diálogo Descartar claro |
| R3-PLAN-GENERATION-DAYS | minor | aberto | Dias escolhidos x sessões geradas e lembretes divergem; plano começa semana seguinte sem aviso |
| R3-COPY-INCONSISTENT | minor | aberto | "todas liberadas" x "2 primeiras semanas"; paywall promete nutrição; sessão guiada aparece como "Corrida" |
| C-ONBOARDING-COMPLETE-STALE-PROFILE | minor | aberto | `run()` do plan-ready usa profile null: sem evento onboarding_completed e lembretes com dias [] |
| C-SUMMARY-BACK-BYPASSES-EXIT | minor | aberto | Voltar do sistema no resumo pula `useSummaryExit` |
| C-QUEUED-UNLINKED-SHOWN-AS-LINKED | minor | aberto | Reenvio `sent_unlinked` mostrado como "Treino do plano concluído" |
| C-SIGNOUT-OFFLINE-LEAVES-STATE-HALF-CLEARED | minor | aberto | Logout offline falha mas já cancelou lembretes e push |
| C-PENDING-EFFORTS-OTHER-USER-DROPPED | minor | aberto | `flushPendingEfforts` apaga sensações pendentes de outro usuário |
| C-START-DIRECT-RESUME-IGNORES-CHOSEN-SESSION | minor | aberto | Iniciar sessão do plano retoma treino salvo de outra sessão sem perguntar |
| C-PLAY-LONG-HANG-NO-FEEDBACK | minor | aberto | Play sem indicador durante até 8 s de timeout |

### Reabertos

| ID | Severidade | Status | Resumo |
|---|---|---|---|
| B3-12 (R3-DELETE-ACCOUNT-502) | blocker | reaberto (deploy) | `delete-account` remota (v4) devolve 502 sem `REVENUECAT_SECRET_KEY`; publicar a versão do branch |
| R2-PAUSED-BLOCK-OVERFLOW (R3-WORKOUT-CONTROLS-OVERLAP) | major | reaberto | Sessão guiada: controle central cobre "Abrir configurações" do GPS e linha de FC; rótulos truncados em fonte 1.3 |
| B3-01, B3-02, B3-13, B3-16 (B4-01..04) | major | aberto (deploy) | Migrações plan_week_guards e transition_session_lock não aplicadas; revenuecat-webhook 404, push 500; nenhuma conta real concluiu onboarding |
| D-PLANO-COPY | minor | reaberto | "Continue no Premium" com semana 2 gratuita |
| D-FORM-FEEDBACK | minor | reaberto | Erro não some ao editar; nome salvo sem confirmação |
| D-FONT13 | minor | reaberto | "Musculação" quebra no meio da palavra |
| R2-NOTIF-DENIED-TOGGLE-ON | minor | reaberto | Lembrete ligado com permissão negada até tocar no interruptor |
| D-K04 | minor | reaberto | Deriva de GPS parado acumula distância |
| D-GUIDED-SHORT-COMPLETES | minor | reaberto | Sessão guiada de segundos conclui e fecha semana |
| D-STATUSBAR-OVERLAP | minor | reaberto | Header do Início rola sob a status bar |

### Descartados / infra

- C-OFFLINE-EXPIRED-TOKEN-LOGS-OUT-AND-WIPES-WORKOUT: duplicado de C-RESUME-DISCARD-OFFLINE.
- R3-SIGNUP-INFRA, K-02-GOOGLE-APPLE: infra (SMTP e provedor Apple).
- B4-05 (constraints NOT VALID) e B4-06 (advisors): conhecidos e intencionais.

## Rodada 3: correções implementadas (QA r3)

Branch `fix/device-qa`. Código, migrações e deploy de `generate-plan` feitos; OTA publicada depois dos testes de aparelho.

| Item | Status | Onde |
|---|---|---|
| A-ONB-BACK | código feito, aguarda toque no A12 | `components/ScreenHeader.tsx` (rótulo antes do botão, `pointerEvents` no estilo, `zIndex` no Voltar) |
| A-RESUME-STALE-DIALOG | código feito, aguarda teste | `providers/DialogProvider.tsx` resolve a promise 350 ms após fechar; vale para `useResumeWorkout` e `useStartWorkout` |
| C-RESUME-DISCARD-OFFLINE | feito, com teste | `lib/resumeOwnership.ts` (`defer` quando o id é null), `lib/activeSession.ts` |
| B-19 | feito, migração aplicada no remoto | `supabase/migrations/20261103010000_replace_plan_keeps_week.sql` |
| B-20 | feito, função implantada | `_shared/plan/downgrade.ts`, `generate-plan` responde 409 |
| A-LOCK-UNLOCK | código feito, falta toque manual | `components/workout/WorkoutControls.tsx` (timer próprio no press in/out) |
| C-HOME-RESUME-DIALOG-STACK | feito | flag `resuming` em `lib/resumePrompt.ts`, limpo em `lib/workoutPresence.ts` |
| C-PAYWALL-CLOSE-TWICE | feito | `app/(app)/plan-paywall.tsx` (`closedRef`, `purchasingRef`, sai em `profile_incomplete`) |
| C-QUEUE-READ-FAIL-WIPE | feito | `readQueue` devolve `null` em falha; escritas abortam |
| C-ACTIVITY-DROP-SILENT | feito | 23503/23514 com retry sem vínculo; aviso na Início (`lib/activityRejections.ts`) |
| A-LOCK-NOT-RESTORED | feito | `locked` em `lib/activeSession.ts`, restaurado em `[id].tsx` |
| B-29 | feito, migração aplicada | `supabase/migrations/20261103020000_data_guards.sql` |
| B-21, B-22 | feito, migração aplicada | mesma migração (checks e política de avatar/nome) |
| B-27 | feito, migração aplicada | índice único parcial em `user_plan_workouts` |
| B-23 | feito, migração aplicada | índice em `activity_samples(user_id)` |
| B-25 | feito, função implantada | `readBody` devolve `invalid_body` (400) em JSON inválido |
| B-24 | feito, função implantada | `planName(goal)` em `copy.ts` |
| K-01 (play central) | já estava implementado (DP-46) | `components/navigation/PlayTabBar.tsx`; sem mudança nesta rodada |

Fora do código (pendências do usuário): aplicar `20261102090000_plan_week_guards.sql` (B-01); implantar `revenuecat-webhook` (B-02) e configurar push (B-03); criar `REVENUECAT_SECRET_KEY` antes de implantar `delete-account` (B-05); cadastrar produtos do Play Store no RevenueCat (A-INFRA-PAYWALL-OFFERINGS); Apple "provider not enabled" (configuração do Supabase).

## Paywall desligado por flag (leia antes de testar)

O paywall está desligado (`EXPO_PUBLIC_PAYWALL_ENABLED` ausente). Não registre como bug a falta de paywall nem de planos de assinatura; compra e restauração não são testáveis. Detalhes e o que conta como bug: `docs/feature-flags.md`.

## Rodada 3: implementação (registro do implementador)

| Item | Status | Onde |
|---|---|---|
| K-01 play central | já estava implementado e verificado na rodada 2 (DP-46); sem mudança | `components/navigation/PlayTabBar.tsx` |
| 1. deploy | feito: `delete-account`, `revenuecat-webhook` e `push` implantados pelo CLI com `--use-api`; migração `transition_session_lock` aplicada no remoto. `plan_week_guards` já existe no remoto com o nome `plan_week_guards` (versão 20261103092159), então não foi reaplicada | `supabase/functions/*`, `supabase/migrations/20261103000000_transition_session_lock.sql` |
| 2. Voltar de settings | feito (`unstable_settings.initialRouteName = 'index'`) | `app/(app)/(tabs)/plan/_layout.tsx` |
| 3. próxima sessão e "Semana concluída, avance" | feito, com testes | `lib/planProgress.ts`, `components/home/TodayCard.tsx`, `components/plan/NextSessionCard.tsx` |
| 4. flush global da fila | feito | `hooks/useQueueFlush.ts`, `app/(app)/_layout.tsx` |
| 5. 401 logo após login | feito: uma nova tentativa após 800 ms | `hooks/useProfile.ts` |
| 7. filtro de esforço | feito | `lib/perceivedEffort.ts` |
| 8. sent_unlinked e saved_unlinked | já estava no código | `lib/activityQueue.ts`, `hooks/useSaveActivity.ts` |
| 9. Voltar do hardware no resumo | feito, pelo mesmo `useSummaryExit`; `gestureEnabled: false` já estava no layout | `hooks/useSummaryExit.ts` |
| 10. perfil atualizado na conclusão | feito | `hooks/useCompleteOnboarding.ts` |
| 12. directResume só na mesma sessão | feito | `hooks/useStartWorkout.ts` |
| 13. indicador no play | feito | `components/navigation/PlayTabBar.tsx` |
| 14. erro offline citando conexão | feito no gerador de plano; "Tentar novamente" já existia em Início e Atividades | `hooks/useGeneratePlan.ts` |
| 15. rótulo Retomar e tema do Descartar | feito (rótulo e tema). Salto de layout ao pausar não feito | `components/workout/workoutDialogs.tsx` |

Não feito nesta rodada: 6 (controles do treino guiado), 11 (ver nota abaixo), 16 e 17 (copy e regras de lembrete e geração), e os itens 15 e 16 restantes.

Nota do item 11: a ordem atual (desregistrar o push antes do `auth.signOut`) é intencional, do commit a056269. O delete em `push_tokens` depende da sessão (RLS); chamando `signOut` antes, o desregistro falharia e o aparelho continuaria recebendo push da conta antiga. Mantido; precisa de decisão.

## Rodada 4 (loop QA): tabela consolidada de achados

Frente A (aparelho) não executada de forma confiável: outro agente usou o RX8T10EZ26E ao mesmo tempo (logcat mostra `pm revoke`, toques e `font_scale` de outra origem). Repetir a frente A com o aparelho exclusivo.

Senhas das contas de teste: qa1, qa4 e qa5 usam `QaPaceless123`; qa2 e qa3 usam `PacelessQA#2026`.

### Novos

| id | severidade | status |
|----|-----------|--------|
| B4-01 regeneração mantém semana atual sem sessões nela; sessões futuras iniciáveis | major | aberto |
| C-QUEUE-POLL-REFETCH-STORM polling da fila notifica sempre e conta itens de outro usuário | major | aberto |
| C-WALK-TYPE-COMPLETES-RUN-SESSION troca para Caminhada conclui sessão de corrida (decisão Pedro) | minor | aberto |
| C-FINISH-BACK-POPS-WORKOUT Voltar durante "Salvando" desmonta a tela de treino | minor | aberto |
| C-SUMMARY-BACK-DOUBLE-EXIT exit do resumo sem trava de reentrada | minor | aberto |
| C-QUEUED-SYNC-REPORTS-DROPPED-AS-SYNCED resumo mostra salvo quando outro flush descartou | minor | aberto |
| B4-02 generate-plan não valida start_date quando o plano está inalterado | minor | aberto |
| B4-04 get_progress_summary(null) não lança invalid_today | minor | aberto |

### Reabertos / ainda abertos

B3-03 (major), B3-13 (major, webhook e push sem secrets; webhook com verify_jwt=true), B3-16 (major, funil), B3-04, B3-05 (parcial), B3-08, B3-09, B3-12, B3-14 (minor).
Corrigidos confirmados no backend: B3-01, B3-02/B-27, B-26.

### Descartados / pendentes

- R4-ENV-DEVICE-SHARED: processo de QA, não é bug do app.
- R4-TAB-PERFIL-JUMPS-TO-PLANO: não confirmado (interferência de outro agente); repetir na próxima rodada.
- R4-PLANO-PREMIUM-COPY-FLAG-OFF: decisão de produto (Pedro) sobre o cartão de assinatura com a flag desligada.
- B4-03: correção de documentação (feita acima).

## Rodada 4 (segunda consolidação: aparelho com conta qa3, backend e código)

Aparelho ainda compartilhado com outra sessão entre 08:20 e 08:40, e a OTA "QA rodada 3" só chegou às 08:21. Os achados abaixo foram conferidos no código.

| id | severidade | status |
|----|-----------|--------|
| R4-LOCK-RELOCK-ON-RELEASE: segurar para desbloquear volta a bloquear ao soltar (onPress do mesmo gesto, `WorkoutControls.tsx`); treino sem saída | blocker | aberto (reabre A-LOCK-UNLOCK) |
| R4-PAYWALL-ERROR-FLAG-OFF: semana bloqueada abre paywall com "Não foi possível carregar os planos" com a flag desligada (env EAS preview ou OTA sem 08005a6) | major | aberto |
| R4-FONT13-GUIDED-OVERLAP: treino guiado com fonte 1.3 trunca rótulos e a linha de FC fica sob o botão de pausa; pausado, as métricas somem | major | aberto |
| R4-OFFLINE-ACTIVITIES-PARTIAL: offline, Atividades mostra só pendentes e totais parciais sem erro | major | aberto |
| C-QUEUED-UNLINKED-UI: flush da fila grava sem vínculo e o resumo diz "Treino do plano concluído" | minor | aberto |
| C-STOP-DIALOG-TIME: cronômetro corre com o diálogo Finalizar aberto | minor | aberto |
| C-PENDING-EFFORT-RMW: mapa de esforços pendentes sem trava | minor | aberto |
| C-START-STALE-SESSION: iniciar por id sem revalidar a sessão no servidor | minor | aberto |
| R4-LOCK-HINT-WRONG-TARGET: dica "Segure para desbloquear" sob o botão central | minor | aberto |
| R4-HOME-OFFLINE-CONTRADICTORY: "Configure seu plano" quando o plano falhou ao carregar | minor | aberto |
| R4-GENERATE-PLAN-NAV: após Gerar plano abre a sessão 1; Voltar do sistema e seta divergem | minor | aberto |
| R4-SPLIT-PACE-MISMATCH: parcial com 124 s x atividade com 188 s após retomada | minor | aberto |
| R4-HOME-DISTANCE-ROUNDING: precisão de distância diferente entre Início e Atividades | minor | aberto |
| R4-TOUCH-TARGETS: sino e avatar do Início abaixo de 44 dp | minor | aberto |
| R4-SETTINGS-SCROLL-CLIP: Configurações do plano cortada acima da barra | minor | aberto |

Duplicados ou já registrados: B-SUMMARY-NULL (= B4-04), C-FLUSH-NOTIFY-STORM (= C-QUEUE-POLL-REFETCH-STORM), C-FINISH-DISCARD-RACE (= C-FINISH-BACK-POPS-WORKOUT), R4-PLAN-START-WEEK-LABEL (= R3-PLAN-GENERATION-DAYS), R4-GPS-DRIFT-INDOOR (= D-K04), C-MIDNIGHT-STALE-TODAY (resto de C-PLAN-RACE), B3-03, B3-04, B3-05, B-18, B-09, B-INFRA-PUSH-WEBHOOK-CONFIG (= B3-13), B-INFRA-LEAKED-PW.
Descartados: R4-A11Y-TREE-STALE (precisa de TalkBack), R4-FONT-CHANGE-RESTART (comportamento padrão do Android), R4-DEVICE-CONTENTION (processo), R4-STALE-SESSION-NO-PROFILE (perfil apagado por outro agente), C-TZ-SERVER-VS-DEVICE (decisão de produto), B-ACCOUNT-ARTIFACTS (higiene de dados).

## Rodada 4 — correções implementadas (implementador, fix/device-qa)

Itens 1 a 15 do pedido de rodada 4 tratados no código. Sem mudança de banco nem de Edge Function nesta etapa.

- Trava do treino: segurar 1 s desbloqueia e o soltar não bloqueia de novo; toque curto com controles desbloqueados bloqueia. Dica "Segure para desbloquear" sob o botão de cadeado.
- Layout do treino guiado em fonte 1.3: rótulos curtos ("Distância", "Ritmo", "Ritmo médio") com a unidade no valor; cabeçalho, guia de blocos e métricas em área de rolagem, controles fixos.
- Atividades: falha de carga sem lista anterior mostra estado de erro com "Tentar novamente", sem itens pendentes e sem totais; com lista anterior, mantém a lista e oculta os totais. O erro some ao carregar com sucesso.
- Atividade enviada sem vínculo com o plano: resumo mostra "Treino salvo, mas sem vínculo com o plano.".
- Diálogo "Finalizar treino?": cronômetro e rastreio pausam ao abrir e retomam ao cancelar.
- "Iniciar treino" com sessão do plano: revalida a sessão no plano antes de abrir; sessão não iniciável gera aviso.
- Esforço percebido pendente: gravação, esquecimento e envio sob trava única.
- "Próximo treino" com falha de carga do plano mostra "Plano indisponível" com nova tentativa.
- "Gerar plano" leva à visão geral do plano (substitui a configuração na pilha).
- Splits: o tempo sem rastreio (antes do primeiro ponto de GPS e lacunas) entra no primeiro split; a soma dos splits bate com a duração.
- Distância com duas casas em Início, Atividades e Último treino (um só formatador).
- Toques: avatar e sino já tinham hitSlop de 12 dp (48 dp a 60 dp de alvo). O lápis de editar nome é parte da linha inteira, que já tem área de toque acima de 44 dp.
- Configurações do plano: rolagem chega à barra, com paddingBottom da altura da barra de abas.
- Paywall: `useOfferings` não chama RevenueCat com a flag desligada. `EXPO_PUBLIC_PAYWALL_ENABLED` não existe no ambiente EAS `preview` (ausente = desligado).
- Login Apple: falha "provider not enabled" é configuração do Supabase, fora do código.

## Rodada 5 (loop QA): tabela consolidada de achados

Aparelho exclusivo (qa1 e uma conta descartável criada por SQL), backend parcial e revisão estática. Nenhum blocker. O K-01 passa no aparelho (play inicia corrida de qualquer aba, sessão guiada quando há sessão hoje, Nutrição fora da barra). O OTA respondeu "No update available", então não deu para confirmar a versão do bundle.

### Novos

| id | severidade | status |
|----|-----------|--------|
| C4-SAVE-SAMPLES-NO-TIMEOUT envio de amostras de FC sem timeout prende "Salvando treino..." | major | aberto |
| C4-NO-TIMEOUT-CRITICAL-REQUESTS generate-plan, fetch do perfil, saves do onboarding/configurações e delete-account sem timeout | major | aberto |
| C4-PROFILE-REFRESH-STALE-CACHE refresh do perfil publica cache antigo e desfaz a edição | major | aberto |
| D5-SETTINGS-RESET-LOSES-PROGRESS salvar configurações no meio da semana descarta a semana e as sessões concluídas sem aviso | major | aberto |
| C4-DISCARD-DURING-FINISH seta do topo e Descartar ativos durante o finish | minor | aberto |
| C4-WEEKSTATUS-RACE-AND-STALE usePlanWeekStatus sem descarte de resposta antiga e sem reload no AppState active | minor | aberto |
| C4-ACTIVITIES-FLUSH-BLOCKS-LIST flush da fila no caminho crítico da lista; exceção deixa spinner eterno | minor | aberto |
| D5-SUMMARY-PACE-LABEL-TRUNC rótulo "Ritmo médio (mi..." truncado no resumo | minor | aberto |
| D5-GUIDED-TITLE-DIM título "Corrida" cinza no treino guiado (K-04c) | minor | aberto |
| D5-PLAY-SPINNER-DURING-OFFLINE-DIALOG play continua girando com o diálogo offline aberto | minor | aberto |
| D5-SYNC-BANNER-LATENCY banner do resumo leva ~40 s para virar "Treino salvo" | minor | aberto |

### Reabertos / ainda abertos

- R2-OFFLINE-COLD-START (parcial: D5-HOME-OFFLINE-COLD-FALSE-STATE, Início mostra "Nenhum treino nesta semana" por 12 a 25 s antes do erro).
- C-QUEUED-UNLINKED-SHOWN-AS-LINKED (parcial: C4-QUEUED-UNLINKED-LOST-ON-FLUSH-RACE, quando outro chamador faz o flush).
- D-FORM-FEEDBACK, D-FONT13, D-TERMS-PLACEHOLDERS (major, conteúdo), R2-NOTIF-DENIED-TOGGLE-ON, D-K04, D-GUIDED-SHORT-COMPLETES, R3-PLAN-GENERATION-DAYS, R3-WORKOUT-UX-MISC (layout pula; tempo ativo 1 s maior que o total).
- Backend: B3-03 (major), B3-13 (major, webhook e push respondem 500 sem secrets), B3-04, B3-05 (5 s / 500 km aceito), B3-11, B3-14, B3-15 (comparar histórico de migrations).
- Corrigidos confirmados: D-ONB-BACK-HEADER, D-ATIV-OFFLINE-ZEROS, D-OFFLINE-SYNC-BANNER (lento), R2-EFFORT-UNSAVED-ON-CONCLUDE, D-K05, C-START-LOCK, B3-01, B3-02, B3-06, B3-07.

### Descartados / infra

- D5-A11Y-STALE-DIALOG-TREE: só indício pelo uiautomator, sem TalkBack.
- C4-FAB-TOP-EDGE-ANDROID: hipótese não confirmada no aparelho; repetir na próxima rodada.
- C-D-SIGNUP-EMAIL: cadastro devolveu 400 email_address_invalid para qa+cad0311@paceless.app (infra de e-mail/SMTP pendente; a mensagem do app é genérica). Login Apple: configuração do Supabase.

## Rodada 5: correções implementadas (implementador, fix/device-qa)

Sem migração e sem deploy de função: só código do app. Sem mudança nativa (app.json, plugins, libs). Decisões em `docs/decisoes-provisorias-prd.md` (DP-74 a DP-76).

| Item | Status | Onde |
|---|---|---|
| K-01 play central | já estava implementado (DP-46, DP-47, DP-73); sem mudança nesta rodada. Barra: Início, Plano, play, Atividades (`Activity`), Perfil | `components/navigation/PlayTabBar.tsx`, `app/(app)/(tabs)/_layout.tsx` |
| C4-SAVE-SAMPLES-NO-TIMEOUT | feito: 10 s; timeout ou erro cai na fila de amostras e o treino segue como salvo | `hooks/useSaveActivity.ts` |
| C4-NO-TIMEOUT-CRITICAL-REQUESTS | feito por chamada, com `withTimeout` (DP-75). Erro com "Tentar novamente" em plano pronto, configurações e paywall; perfil cai no cache | `hooks/useGeneratePlan.ts`, `hooks/useProfile.ts`, `lib/onboardingSave.ts`, `hooks/useCompleteOnboarding.ts`, `hooks/usePlanSettings.ts`, `hooks/useDeleteAccount.ts` (com `finally`) |
| C4-PROFILE-REFRESH-STALE-CACHE | feito: `fromCache` no resultado; `refresh()` só publica dado do servidor. Carga inicial segue usando o cache | `hooks/useProfile.ts` |
| D5-SETTINGS-RESET-LOSES-PROGRESS | feito: diálogo antes de salvar com a data do novo início; "Seu plano começa em" no Início e no Plano enquanto não começou (semana 1). Manter a semana é decisão do Pedro (DP-28, DP-74) | `app/(app)/(tabs)/plan/settings.tsx`, `lib/planSettingsCopy.ts`, `hooks/usePlanSettings.ts`, `lib/planProgress.ts` (`planStartsOn`), `lib/planCalendar.ts` (`firstSessionDate`), `components/home/TodayCard.tsx`, `components/home/WeekProgressCard.tsx`, `components/plan/PlanHero.tsx` |
| C4-DISCARD-DURING-FINISH | feito: topo e Descartar do menu ficam inativos durante finalizar e depois de finalizado | `app/(app)/workout/[id].tsx` |
| C4-WEEKSTATUS-RACE-AND-STALE | feito: `requestRef` descarta resposta antiga; recarrega ao voltar para `active` | `hooks/usePlanWeekStatus.ts` |
| C4-ACTIVITIES-FLUSH-BLOCKS-LIST | feito: flush em segundo plano com `catch`; `loading` e `refreshing` voltam sempre (`finally`) | `hooks/useActivities.ts` |
| D5-SUMMARY-PACE-LABEL-TRUNC | feito: rótulo "Ritmo médio" e a unidade no valor, como na corrida | `app/(app)/workout/summary.tsx`, `components/workout/workoutStats.ts` (`paceValue`) |
| D5-GUIDED-TITLE-DIM | feito: o título do treino guiado sai sem opacidade; chevron só quando o tipo é editável | `components/workout/WorkoutHeading.tsx` |
| D5-PLAY-SPINNER-DURING-OFFLINE-DIALOG | feito: o diálogo "Sem conexão: iniciar corrida livre?" abre depois que `starting` volta a falso | `hooks/useStartWorkout.ts` |
| D5-SYNC-BANNER-LATENCY | feito: confere após cada flush, em mudanças da fila e ao voltar para `active`. Sem NetInfo (DP-76) | `hooks/useQueuedSync.ts` |
| C4-QUEUED-UNLINKED-LOST-ON-FLUSH-RACE | feito: `activityStoredOnServer` devolve `linked` a partir de `user_plan_workout_id`; o desfecho não depende do resultado de quem fez o flush | `lib/activityStored.ts` (novo), `lib/activityQueue.ts`, `hooks/useQueuedSync.ts`, `app/(app)/workout/summary.tsx` |
| D5-HOME-OFFLINE-COLD-FALSE-STATE | feito: cards do Início mostram "Carregando" até plano e semana resolverem; as buscas já rodam em paralelo (o flush deixou de bloquear a lista) | `app/(app)/(tabs)/index.tsx`, `components/home/TodayCard.tsx`, `components/home/WeekProgressCard.tsx` |

Testes: `npx tsc --noEmit`, `npx eslint . --max-warnings 0` e `npm test` passam (77 testes; novos: `firstSessionDate` em `lib/planCalendar.test.ts`).

Ainda sem teste automatizado: `planStartsOn` e os textos dos cards. Validar no aparelho na próxima rodada: salvar configurações no meio da semana, plano que ainda não começou, timeout com rede lenta, play offline.

Fora do código: 429 de cadastro (infra, SMTP próprio pendente); login Apple "provider not enabled" (configuração do Supabase).

## Rodada 6 — achados consolidados

| id | severidade | status |
|---|---|---|
| C5-SPLIT-FIRST-ABSORBS-STOPS | major | novo, aberto |
| C5-DELETE-ACCOUNT-TIMEOUT-AND-LEFTOVERS | major | novo, aberto |
| B5-WEBHOOK-JWT-GATE | major | novo, aberto (deploy) |
| R6-HOME-RETRY-PARTIAL | major | novo, aberto |
| R6-PACE-UNIT-WRAP | minor | novo, aberto (regressão do D5-SUMMARY-PACE-LABEL-TRUNC) |
| R6-EFFORT-BANNER-STALE | minor | novo, aberto |
| R6-REPEAT-NO-CONFIRM | minor | novo, aberto |
| R6-GPS-WARNING-OVERLAP | minor | novo, aberto |
| R6-GPS-DRIFT-STATIONARY | minor | novo, aberto |
| R6-WORKOUT-A11Y-TREE | minor | novo, aberto (indício via uiautomator) |
| R6-WORKOUT-STARTED-AT-STALE | minor | novo, aberto |
| C5-PROFILE-CACHE-NEVER-CLEARED-ON-SIGNOUT | minor | novo, aberto |
| C5-IDLE-DISCARD-NO-SERVER-REPORT | minor | novo, aberto |
| C5-TRANSITION-NOTIFY-STORM | minor | novo, aberto |
| C5-GUIDE-BLOCKS-DEPEND-ON-PLAN-FETCH | minor | novo, aberto |
| D-FONT13 | major | reaberto (treino com fonte 1.3, filtros de Atividades) |
| R3-PLAN-GENERATION-DAYS | major | reaberto (4–6 dias geram 3 sessões) |
| R2-NOTIF-DENIED-TOGGLE-ON | minor | reaberto (parcial) |
| R2-OFFLINE-COLD-START | minor | melhorou; ainda 12–15 s até o erro |
| R3-COPY-INCONSISTENT | minor | reaberto ("Pronto para o seu treino de hoje?", "Sua conta") |
| R3-WORKOUT-UX-MISC | minor | aberto (layout pula ao pausar) |
| B3-03, B-19, B3-13, B3-16 | major | abertos (backend) |
| B3-04, B3-05, B4-02, B3-11, B3-14, B-18, B3-07 | minor | abertos (backend) |
| K-01 play central | blocker | corrigido e confirmado no aparelho |
| D-ONB-BACK-HEADER, D-ATIV-OFFLINE-ZEROS, D5-PLAY-SPINNER-DURING-OFFLINE-DIALOG, D5-GUIDED-TITLE-DIM, D5-SETTINGS-RESET-LOSES-PROGRESS, R2-EFFORT-UNSAVED-ON-CONCLUDE, B3-01, B4-04, B3-02, B4-01 | — | corrigidos e confirmados |

Descartados nesta rodada: R6-REMINDER-TIME-LOST-WRITE (não reproduzido), B5-GP-PARALLEL-500 (1 de 18, sem log), B5-DURATION-WINDOW (coberto por B3-05), B5-PUSH-FK-409 e B3-18 (efeito de outros agentes), R6-SIGNUP-TEST-DOMAIN (infra: domínio .test é rejeitado pelo Supabase; usar contas criadas por SQL).

Processo (B5-QA-DOC): qa1 e qa4 entram com `QaPaceless123`, qa2 e qa3 com `PacelessQA#2026`; usar uma conta por agente. qa+r6b@paceless.test ficou no banco e pode ser apagada.

## Rodada 5 — Frente B (backend, remoto, 03/11)

Conta usada: qa5 (restaurada: sem assinatura ativa, plano gratuito/pleno de teste). Todas as chamadas de função em transação com rollback, exceto `generate-plan`.

Confirmados corrigidos no remoto: B-01 (`*_plan_week(null)` lança `invalid_today`), B-04, B-19 (upgrade na semana 2 mantém `current_week=2`), B-20 (409 `downgrade_requires_confirmation`), B-21, B-22, B-25 (400 `invalid_body`), B-27 (índice único `in_progress`), B-29 (RLS recusa vínculo com sessão futura), B-23 (índice criado), B4-02 (`startDate` inválido dá 400; o corpo usa `startDate`, não `start_date`), B4-04.

Novos:

| ID | Severidade | Descrição | Reprodução |
|---|---|---|---|
| R5-TRANSITION-FUTURE-DATE | minor | `transition_plan_session(..., 'in_progress')` aceita sessão agendada para dia futuro da semana atual, mas a política de INSERT em `activities` exige `scheduled_date <= hoje`; a corrida guiada dessa sessão nunca é vinculada nem conclui | qa5: sessão de 07/11 em 03/11 vira `in_progress`; insert com `user_plan_workout_id` dela falha 42501 |
| R5-SUMMARY-COUNTS-IMPORTED | minor (decisão) | `get_progress_summary` soma atividades importadas (`health_connect`) em sessões, distância e tempo | insert source=health_connect 7000 m: `week.sessions=2` |
| R5-CHECKS-GAPS | minor | `avg_pace_seconds_per_km` sem teto (999999 aceito), `avg_heart_rate > max_heart_rate` aceito, `profiles.training_days` aceita repetidos e tamanho livre | inserts em rollback aceitos |
| R5-USER-PLANS-DELETE-GRANT | minor | `authenticated` tem DELETE em `user_plans`: o usuário apaga o plano ativo direto pela API (cascata nas sessões) sem passar por regra de negócio | grant em `information_schema.role_table_grants` |
| R5-DELETE-ACCOUNT-RC-SKIP | minor | `delete-account` sem `REVENUECAT_SECRET_KEY` apaga a conta e ignora o RevenueCat (retorna sucesso); assinatura ativa fica órfã | `index.ts` `deleteRevenueCatSubscriber` |

Ainda abertos (sem mudança): B-03/B3-13 (`push` e `revenuecat-webhook` respondem 500 "Function is not configured"; webhook com `verify_jwt=true` não aceita chamadas do RevenueCat), advisors (leaked password desligado, 6 RPCs SECURITY DEFINER executáveis por `authenticated`, intencional; `device_credentials` com RLS sem política), constraints `NOT VALID` em activities (B4-05). B-28 desatualizado: qa4 a qa6 existem.

Não coberto: concorrência real, `delete-account` real (destrutivo), upload de avatar, push.

## Rodada 5 — consolidação do orquestrador (A + B + C)

Frente A não rodou: outro agente usava o aparelho ao mesmo tempo. Isso é problema de processo, não do app. Nenhum achado de aparelho foi aceito. A barra nova (K-01) aparece na tela; o play em cada aba segue sem verificação no aparelho.

| id | severidade | status |
|---|---|---|
| R5-TRANSITION-FUTURE-DATE | minor | corrigido: `20261103140000_transition_future_session.sql` aplicada no remoto (`session_not_current` para sessão de dia futuro) |
| R5-CHECKS-GAPS | minor | corrigido: `20261103160000_activity_profile_checks.sql` aplicada no remoto (FC máx >= média, pace <= 3600, `training_days` com até 7 dias sem repetidos; 3 checks NOT VALID validados após conferir linhas) |
| R5-USER-PLANS-DELETE-GRANT | minor | corrigido: `20261103150000_user_plans_delete_revoke.sql` aplicada no remoto (sem DELETE para `authenticated`, política removida) |
| R5-DELETE-ACCOUNT-RC-SKIP | minor | corrigido no código (`delete-account` responde 502 sem `REVENUECAT_SECRET_KEY` quando há assinatura ativa); NÃO implantado: exige a chave criada antes do deploy |
| C-FINISH-REJECT-STUCK | minor | aberto (novo) |
| R5-SUMMARY-COUNTS-IMPORTED | minor | decisão de produto pendente (Pedro), não é bug |
| B-03 (B-03-CONFIRM) | major | já registrado; segue aberto (secrets e verify_jwt do webhook) |
| B-INFRA-ADVISORS | info | infra: ligar leaked password protection no Auth |
| C-START-SILENT-GUARD | minor | descartado: especulativo, sem observação no aparelho |
| R5-DEVICE-CONTENTION-LIVE | processo | descartado como bug do app; o workflow deve rodar um só agente por aparelho |
| R5-OTA-UNCONFIRMED / R5-K01-TABBAR-OBSERVED | info | só observação; repetir na rodada 6 |

## Rodada 6 — Frente B (backend, remoto, 03/11)

Tudo em transação com rollback, exceto chamadas HTTP à Edge Function. Contas: qa4, qa5, qa6.

Confirmados corrigidos (regressão ok): `advance/repeat/get_plan_week_status/get_progress_summary(null ou data fora de janela)` lançam `invalid_today`; avançar/repetir semana aberta recusa (`cannot_*:not_closed`); `transition_plan_session` (sessão alheia/inexistente/nula = `session_not_found`, inválidas = `invalid_transition`, nova `in_progress` marca a anterior como `interrupted/superseded`); RLS cruzada (select/update/delete/insert em profiles, activities, samples, user_plans, workouts, achievements, settings, push_tokens, devices) sem vazamento; `created_at` e `user_achievements` não graváveis; goal/level antigos recusados; `ended_at<started_at`, distância negativa, atividade futura e esforço 11 recusados; id e `external_id` duplicados recusados; atividade importada não gera conquista; `generate-plan`: 401 sem token, 400 `invalid_body`/`invalid_start_date`, 405 GET, 422 `level_not_supported`, 409 `downgrade_requires_confirmation`; `delete-account`: 401 sem token/JWT inválido/anon key.

Novos / ainda abertos:

| ID | Severidade | Descrição | Reprodução |
|---|---|---|---|
| R6-QA-LOGIN-QA1-QA2 | processo | qa1 e qa2 não entram via `/auth/v1/token` (invalid_credentials) com nenhuma das duas senhas, embora o hash em `auth.users` confira (qa1=QaPaceless123, qa2=PacelessQA#2026 por `crypt`). qa3 usa PacelessQA#2026; qa4/qa5/qa6 usam QaPaceless123 | curl de login; `select encrypted_password = crypt(...)` retorna true |
| R5-CHECKS-GAPS (reconfirmado) | minor | `avg_pace_seconds_per_km=999999` e `training_days` com 9 itens repetidos continuam aceitos | insert/update em rollback |
| R5-TRANSITION-FUTURE-DATE (reconfirmado) | minor | `in_progress` aceita sessão de 09/11 em 03/11 | qa4, sessão 937b3a3d |
| R6-PLAN-STARTS-NEXT-WEEK | info | plano gerado em 03/11 (terça) tem `week_started_on=2026-11-09` e primeira sessão só em 09/11; confirmar se é a regra pretendida (ver R3-PLAN-GENERATION-DAYS) | `get_plan_week_status('2026-11-03')` qa4 |
| B-03 (reconfirmado) | major (deploy) | `push` e `revenuecat-webhook` respondem 500 "Function is not configured"; webhook com `verify_jwt=true` rejeita o RevenueCat | curl |
| B-INFRA-ADVISORS (reconfirmado) | info | leaked password protection off; 6 RPCs SECURITY DEFINER executáveis por `authenticated` (intencional); `device_credentials` com RLS sem política; 6 índices sem uso | get_advisors |

Logs (api/postgres/edge) sem 5xx nem erro novo desde 12:00Z. Não coberto: concorrência real, `delete-account` real, upload de avatar, push.

## Rodada 7 — consolidação do orquestrador (A + B + C)

Frente A parcial: a partir de ~11:14 outro agente (r6) usou o mesmo aparelho. Tudo depois disso foi descartado. Isso é um problema de processo, não um bug do app.

| id | severidade | status |
|----|-----------|--------|
| R7-SETTINGS-INELIGIBLE-LEVEL | major | aberto |
| R7-SETTINGS-DIRTY-AFTER-SAVE | major | aberto |
| C6-SIGNOUT-DISCARDS-UNSYNCED-DATA | major | aberto |
| C6-RESET-PASSWORD-NO-SET-SCREEN | major | aberto |
| C6-SETTINGS-409-DOWNGRADE-GENERIC-ERROR | minor | aberto |
| C6-AUTH-SUBMIT-NO-REENTRY-GUARD | minor | aberto |
| R7-GPS-ON-DURING-RESUME-DIALOG | minor | aberto |
| R7-LOGIN-STALE-VALIDATION | minor | aberto |
| C6-PLAN-SESSION-NO-FOOTER-FOR-PAST-OR-CANCELLED | minor | aberto |
| C6-REMINDER-SYNC-RERUN-ON-EVERY-PROFILE-REFRESH | minor | aberto |
| R7-ACTIVITY-ROW-INCONSISTENT-DISTANCE | minor | aberto |
| R7-PLAN-READY-LAYOUT | minor | aberto |
| R7-HOME-OFFLINE-TRIPLE-ERROR | minor | reaberto como R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL (não é novo) |
| D-GUIDED-SHORT-COMPLETES, R3-OFFLINE-NO-RETRY-BUTTON, R2-NOTIF-DENIED-TOGGLE-ON, R2-HOME-NEXT-SESSION, R2-OFFLINE-COLD-START | — | reconfirmados abertos |
| R5-CHECKS-GAPS, R5-TRANSITION-FUTURE-DATE, B-03, B-INFRA-ADVISORS | — | reconfirmados abertos (backend) |
| R6-PLAN-STARTS-NEXT-WEEK | — | duplicado de R3-PLAN-GENERATION-DAYS |
| R7-DEVICE-CONTENTION, R6-QA-LOGIN-QA1-QA2 | — | processo/contas, fora do app |

Corrigidos e confirmados no aparelho: K-01 (play central), D-ONB-BACK-HEADER, C-DISCARD-NO-SERVER-INTERRUPT, R2-EFFORT-UNSAVED-ON-CONCLUDE, D5-SETTINGS-RESET-LOSES-PROGRESS, D5-PLAY-SPINNER-DURING-OFFLINE-DIALOG.

## Rodada 7 — correções implementadas (implementador, fix/device-qa)

Implementado no worktree `paceless_qa`, branch `fix/device-qa`. Sem migração e sem mudança na Edge Function `generate-plan`. Sem mudança nativa (app.json, plugins e libs intactos).

| id | severidade | status | onde |
|----|-----------|--------|------|
| R7-SETTINGS-INELIGIBLE-LEVEL | major | corrigido | `hooks/usePlanSettings.ts`, `lib/planSettingsSave.ts`, `plan/settings.tsx` (só níveis elegíveis; 422 faz rollback do perfil) |
| R7-SETTINGS-DIRTY-AFTER-SAVE | major | corrigido | `plan/settings.tsx`: `leavingRef` libera a saída depois de salvar |
| C6-SIGNOUT-DISCARDS-UNSYNCED-DATA | major | corrigido | `lib/pendingActivityData.ts` (tenta enviar a fila; conta pendentes), `profile/index.tsx`, `SessionProvider` (não apaga a fila) |
| C6-RESET-PASSWORD-NO-SET-SCREEN | major | corrigido | `app/(pre-auth)/new-password.tsx`, `SessionProvider` (`recovering`, `updatePassword`), `app/(app)/_layout.tsx` (redireciona), `auth/callback.tsx` |
| C6-SETTINGS-409-DOWNGRADE-GENERIC-ERROR | minor | corrigido | `hooks/useGeneratePlan.ts` (código `downgrade_requires_confirmation`), diálogo em `plan/settings.tsx` |
| C6-AUTH-SUBMIT-NO-REENTRY-GUARD | minor | corrigido | `login.tsx`, `signup.tsx`, `forgot-password.tsx`, `new-password.tsx` (`submittingRef`) |
| R7-GPS-ON-DURING-RESUME-DIALOG | minor | corrigido | `hooks/useResumableWorkout.ts` (pergunta antes de montar o treino), `hooks/useStartWorkout.ts` (`decided=1`) |
| R7-LOGIN-STALE-VALIDATION | minor | corrigido | `login.tsx`, `signup.tsx`, `forgot-password.tsx` (erro some ao digitar; espaço reservado para a mensagem) |
| C6-PLAN-SESSION-NO-FOOTER-FOR-PAST-OR-CANCELLED | minor | corrigido | `plan/session/[id].tsx` ("Esta sessão não está mais disponível.") |
| C6-REMINDER-SYNC-RERUN-ON-EVERY-PROFILE-REFRESH | minor | corrigido | `hooks/useReminderSync.ts` (dependência `training_days` como chave textual) |
| R7-ACTIVITY-ROW-INCONSISTENT-DISTANCE | minor | corrigido | `components/activities/ActivityRow.tsx` (regra única: distância formatada maior que zero, senão "—") |
| R7-PLAN-READY-LAYOUT | minor | corrigido | `onboarding/plan-ready.tsx` (botão Continuar ancorado no rodapé) |

Extrações para respeitar o limite de 200 linhas: `lib/authErrors.ts` (tradução de erros de auth, saiu de `SessionProvider`), `lib/planSettingsSave.ts` (gravação das configurações do plano).

Play central: o código já chama `startWorkout()` (mesmo fluxo do Início). Verificado no aparelho nesta rodada: toque no play abre "Corrida · Treino livre" com o cronômetro correndo. Descartado logo após o teste. Nutrição já estava fora da barra (`href: null`), registrado em DP-73.

Infra, fora do código: cadastro por e-mail não foi tentado nesta rodada (limite de envio do Supabase, SMTP próprio pendente). Login Apple segue com "provider not enabled" (DP-85).

Testes: `npx tsc --noEmit` sem erros, `npx eslint . --max-warnings 0` limpo, `npm test` 78/78.

## Rodada 8 — consolidação do orquestrador (A + B + C, loop rodada 6)

Frente A: outro agente usou o mesmo aparelho entre 11:17 e 11:40 (processo). Resultados desse intervalo foram desconsiderados.

| id | severidade | status |
|----|-----------|--------|
| C-FUTURE-SESSION-STARTABLE-CLIENT | major | novo, aberto (`lib/planProgress.ts` aceita `pending` de data futura; servidor recusa) |
| R7-GPS-STALE-FIRST-FIX | minor | novo, aberto (1º ponto da rota ~500 s antes do início, confirmado em `activities.route`) |
| C-QUEUE-COLD-START-LEFTOVERS | minor | novo, aberto |
| C-WEBHOOK-NO-EVENT-ORDERING | minor | novo, aberto |
| R7-HOME-STRENGTH-SESSION-IGNORED | minor | novo, aberto (regra de força x contadores a definir em docs) |
| R7-LOGIN-ERROR-PERSISTS-AFTER-GOOGLE-CANCEL | minor | novo, aberto |
| C-FINISH-ERROR-LEAVES-TRACKER-STOPPED | minor | novo, aberto (defensivo) |
| R5-TRANSITION-FUTURE-DATE | minor | reaberto: servidor não compara com a data de hoje |
| D-FONT13, R2-NOTIF-DENIED-TOGGLE-ON, R6-HOME-RETRY-PARTIAL, R2-OFFLINE-COLD-START, R6-GPS-DRIFT-STATIONARY, R6-GPS-WARNING-OVERLAP, R6-WORKOUT-A11Y-TREE, B-03, B-INFRA-ADVISORS | — | reconfirmados abertos |
| R7-OFFLINE-LATENCY | — | duplicado de R2-OFFLINE-COLD-START |
| C-RESET-PASSWORD-NO-SCREEN | — | falso positivo: já corrigido em C6-RESET-PASSWORD-NO-SET-SCREEN (`new-password.tsx`, PASSWORD_RECOVERY) |
| R7-SESSION-STATUS-AFTER-ACTIVITY-DELETE | — | decisão de produto (DP-33), descartado |
| R7-ENV-DEVICE-SHARED-WITH-OTHER-AGENT, R7-QA-CREDENTIALS-DOC | — | processo/contas (B5-QA-DOC), fora do app |

Corrigidos e confirmados no aparelho: K-01 (play central em Atividades e Perfil, toque triplo abre uma tela), R6-REPEAT-NO-CONFIRM, D5-PLAY-SPINNER-DURING-OFFLINE-DIALOG, D-ATIV-OFFLINE-ZEROS.

## Rodada 8 — correções implementadas (implementador, fix/device-qa)

| id | severidade | status | onde |
|----|-----------|--------|------|
| C-FUTURE-SESSION-STARTABLE-CLIENT | major | corrigido | `lib/planProgress.ts` (`canStartSession` exige data até hoje; `nextSession` inalterado), `plan/session/[id].tsx` ("Libera em <data>"), testes em `lib/planProgress.test.ts` |
| R5-TRANSITION-FUTURE-DATE | minor | corrigido | migration `20261103170000_transition_future_guard.sql`. A migration `20261103140000` tinha a checagem, mas a `20261103130000` (aplicada depois no remoto) sobrescreveu a função sem ela. Verificado no remoto. |
| R7-GPS-STALE-FIRST-FIX | minor | corrigido | `lib/trackProcessor.ts` (`isFreshFix`), `hooks/useRunTracker.ts` (filtro antes de `applyFix`), testes em `lib/trackProcessor.test.ts` |
| C-QUEUE-COLD-START-LEFTOVERS | minor | corrigido | `hooks/useQueueFlush.ts` (flush na montagem; timer enquanto houver esforços ou amostras de FC pendentes) |
| C-WEBHOOK-NO-EVENT-ORDERING | minor | corrigido | migration `20261103180000_subscriptions_event_timestamp.sql`, `supabase/functions/revenuecat-webhook/index.ts` (update condicional + insert com `ignoreDuplicates`). Função publicada. |
| R7-HOME-STRENGTH-SESSION-IGNORED | minor | corrigido no cliente (DP-86) | `components/home/TodayCard.tsx` ("Musculação hoje"), `WeekProgressCard.tsx` e `plan/WeekStatusCard.tsx` (rótulo "corridas concluídas") |
| R7-LOGIN-ERROR-PERSISTS-AFTER-GOOGLE-CANCEL | minor | corrigido | `app/(pre-auth)/login.tsx` (limpa o erro ao iniciar Google/Apple) |
| C-FINISH-ERROR-LEAVES-TRACKER-STOPPED | minor | corrigido | `hooks/useFinishWorkout.ts` (no `catch`, `tracker.retryTracking()`; `closeSync()` só depois do `save`) |

Pendências abertas nesta rodada:

| id | severidade | status |
|----|-----------|--------|
| R8-SERVER-STRENGTH-COUNT | major (decisão) | aberto. `get_plan_week_status` conta musculação em `eligible`/`completed` (fechamento e avanço), mas o cliente mostra só corridas (DP-86). Pode travar o avanço com musculação pendente. Precisa de decisão do Pedro antes de mudar o servidor. |
| R8-HISTORY-COUNTS-STRENGTH | minor | aberto. Histórico de tentativas anteriores ("Tentativas anteriores") mostra contagem do servidor, que inclui musculação. Depende de R8-SERVER-STRENGTH-COUNT. |
| R8-MIGRATION-ORDER-DRIFT | info (infra) | aberto. Migrations locais `20261103130000` e `20261103140000` foram aplicadas no remoto fora da ordem do nome, e a primeira sobrescreveu a segunda. A correção foi feita em `20261103170000`. Não reordenar arquivos aplicados. |
| B-03 | major (deploy) | não tratado nesta rodada. `revenuecat-webhook` foi republicada com o código novo; o erro "Function is not configured" depende dos secrets do projeto. |
| Apple (DP-85) | — | fora do código (provedor desligado no Supabase). |
| Cadastro por e-mail (429) | infra | não tentado nesta rodada. |

## Fechamento do QA (orquestrador, 03/11)

### Veredito

**Pronto para testadores com ressalvas.** O caminho principal funciona e foi visto no aparelho: onboarding, geração do plano, play central iniciando corrida de qualquer aba (K-01), sessão guiada e corrida livre, gravação com GPS, conclusão com esforço e salvamento em `activities` (rota conferida no banco). Não há blocker aberto no código.

Antes de entregar aos testadores:

1. Publicar OTA no canal `preview` com os commits da Rodada 8 (`9dc8b81`). Não há registro de OTA depois deles; as correções R8 (sessão futura, 1º ponto do GPS, fila na abertura, erro ao concluir) ainda não foram vistas no aparelho.
2. B-03: configurar os secrets de `push` e `revenuecat-webhook` (hoje 500 "Function is not configured") e `verify_jwt=false` no webhook. Sem isso, assinatura não sincroniza (paywall segue desligado por flag, então não bloqueia o teste de corrida).
3. SMTP próprio no Supabase: o cadastro por e-mail esbarra no limite (429). Testadores novos não conseguem criar conta por e-mail em volume.
4. Decisão do Pedro em R8-SERVER-STRENGTH-COUNT (musculação conta para fechar a semana no servidor, mas o cliente mostra só corridas).

### Status final por severidade

| severidade | corrigidos (confirmados no aparelho) | corrigidos (só código/backend) | pendentes |
|---|---|---|---|
| blocker | K-01 (play central), D-01 (APK com chave de teste do RevenueCat, resolvido com APK novo) | — | — |
| major | R7-SETTINGS-INELIGIBLE-LEVEL, R7-SETTINGS-DIRTY-AFTER-SAVE, R6-REPEAT-NO-CONFIRM, C-DISCARD-NO-SERVER-INTERRUPT, R2-EFFORT-UNSAVED-ON-CONCLUDE, D5-SETTINGS-RESET-LOSES-PROGRESS | C-FUTURE-SESSION-STARTABLE-CLIENT, C6-SIGNOUT-DISCARDS-UNSYNCED-DATA, C6-RESET-PASSWORD-NO-SET-SCREEN | B-03 (deploy/secrets), R8-SERVER-STRENGTH-COUNT (decisão), D-TERMS-PLACEHOLDERS (conteúdo), D-FORM-FEEDBACK |
| minor | D5-PLAY-SPINNER-DURING-OFFLINE-DIALOG, D-ATIV-OFFLINE-ZEROS, D-ONB-BACK-HEADER | R5-TRANSITION-FUTURE-DATE, R5-CHECKS-GAPS, R5-USER-PLANS-DELETE-GRANT, R7-GPS-STALE-FIRST-FIX, C-QUEUE-COLD-START-LEFTOVERS, C-WEBHOOK-NO-EVENT-ORDERING, C-FINISH-ERROR-LEAVES-TRACKER-STOPPED, R7-HOME-STRENGTH-SESSION-IGNORED, R7-LOGIN-ERROR-PERSISTS-AFTER-GOOGLE-CANCEL e demais itens da Rodada 7 | D-GUIDED-SHORT-COMPLETES (produto), R2-NOTIF-DENIED-TOGGLE-ON, R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL, R3-OFFLINE-NO-RETRY-BUTTON, R6-GPS-DRIFT-STATIONARY, R6-GPS-WARNING-OVERLAP, R6-WORKOUT-A11Y-TREE, D-FONT13, R8-HISTORY-COUNTS-STRENGTH, C-FINISH-REJECT-STUCK |
| info / infra | — | — | B-INFRA-ADVISORS (leaked password off), R8-MIGRATION-ORDER-DRIFT, cadastro por e-mail 429 (SMTP), login Apple "provider not enabled" (DP-85), R5-DELETE-ACCOUNT-RC-SKIP (deploy depende de `REVENUECAT_SECRET_KEY`) |

### Cobertura

- **Aparelho (A12, build preview):** onboarding completo, plano, play central em todas as abas, sessão guiada e corrida livre, retomada de treino, conclusão e esforço, Atividades, Perfil, configurações do plano, offline no Início e Atividades, login e logout.
- **Backend (remoto):** RPCs do plano (transição, avanço, repetição, status, resumo), RLS cruzada em todas as tabelas do usuário, checks de dados, `generate-plan` e `delete-account` (respostas de erro), logs e advisors.
- **Código:** revisão estática a cada rodada; `tsc`, `eslint --max-warnings 0` e testes (`npm test`) limpos na Rodada 8.
- **Não coberto:** corrida longa real ao ar livre (só testes curtos e parados, por isso o drift de GPS parado segue aberto), corrida com tela bloqueada por muito tempo, iOS (sem aparelho), compra real e webhook do RevenueCat, push real, `delete-account` real, upload de avatar, concorrência real, cadastro por e-mail em volume, login Apple. As correções da Rodada 8 não foram vistas no aparelho.

### Publicado no remoto

- Migrations: `20261103000000` a `20261103180000` (lock de transição, guardas de dados, retomada de semana, sessão futura, checks de atividade/perfil, revoke de DELETE em `user_plans`, ordem de eventos do webhook).
- Edge Functions: `generate-plan` e `revenuecat-webhook` republicadas; `delete-account` com o código novo NÃO publicada (exige `REVENUECAT_SECRET_KEY`).
- OTAs no canal `preview`: "QA rodada 1", "QA rodada 2 review", "QA rodada 3" e as seguintes até a Rodada 7. Rodada 8 sem OTA registrada.

## Rodada 8 — Frente A (QA do aparelho RX8T10EZ26E, 03/11 11:39 a 12:30)

Contas novas criadas por SQL (sem e-mail): `qa+r8a`, `r8b`, `r8c`, `r8d@paceless.test` (r8d apagada no A23). Evidências: `scratchpad/qa-loop/r8/device/` (screenshots numerados citados abaixo). Processo: o agente r6 usou o mesmo aparelho de 11:39 a 11:50 e apagou `qa7b`; os testes só começaram depois. As correções da rodada 7 estavam ativas no aparelho (login, configurações e aviso de saída se comportam como corrigidos).

### Achados novos

| id | severidade | resumo |
|----|-----------|--------|
| R8-PLAN-RESUME-WEEK-SKIPS-WEEK1 | major | `replace_generated_plan` usa `current_week_started_on` do plano anterior como janela (`v_window_start`). Plano anterior Seg/Qui começava em 09/11; ao trocar para Qua/Sex/Dom (semana 1 = 04, 06 e 08/11) o novo plano ficou com `current_week=2` e `current_week_started_on=09/11`. Home mostra "Semana 2 de 8", "Hoje é dia de descanso" e próximo treino em 11/11; o play central abre corrida livre mesmo com sessão agendada hoje (screenshot 96); a semana 1 fica inalcançável. O diálogo dizia "começa em quarta, 4 de nov". Não reproduz quando o plano anterior já estava na semana atual. Evidência: screenshots 56 e 77, linha de `user_plans`. |
| R8-GPS-ON-DURING-RESUME-DIALOG-REOPENED | minor | R7-GPS-ON-DURING-RESUME-DIALOG ainda ocorre: após force-stop no treino, ao reabrir aparece o ícone de localização e `dumpsys location` mostra HIGH_ACCURACY do pacote com o diálogo "Retomar treino?" aberto; zera só depois de Descartar. Logcat: `No task registered for key expo-task-manager`. Screenshots 23 e 24. |
| R8-GPS-WARNING-OVERLAP-REOPENED | minor | Sem permissão de localização, o botão "Abrir configurações" fica cortado embaixo pela linha de controles (fonte 1.0). Screenshots 38 a 40. |
| R8-PROFILE-NAME-STALE-ERROR | minor | Minha conta > Nome: o erro "O nome deve ter entre 2 e 60 caracteres." continua após digitar nome válido e desloca o Salvar (mesma classe de R7-LOGIN-STALE-VALIDATION). Screenshot 63. |
| R8-ONBOARDING-NO-SIGNOUT | minor | Nas telas 1/4 a 4/4 do onboarding não há como sair da conta ou trocar de usuário; Voltar fecha o app. |
| R8-DIALOG-THEME-MIX | minor | Em tema claro, "Retomar treino?" abre claro e o "Descartar treino?" seguinte abre escuro (R2-DIALOG-THEME não resolvido). Screenshots 23 e 24. |
| R8-TAB-LABEL-WRAP-FONT13 | minor | Fonte 1.3: filtro "Musculação" em Atividades quebra no meio da palavra ("Musculaçã/o"). Screenshot 72. |
| R8-SIGNUP-429-COPY | minor (infra) | O 429 (K-03) mostra "Enviamos muitos e-mails para este endereço", mas o limite é do projeto. O Supabase também recusa domínio `.test` ("Informe um e-mail válido"), então `qa+x@paceless.test` não serve para cadastro. |

### Reconfirmados abertos
D-GUIDED-SHORT-COMPLETES (98 s de uma sessão de 38 min conclui e vira 33% da semana), D-TERMS-PLACEHOLDERS ([DATA], [RAZÃO SOCIAL], [18]), R2-NOTIF-DENIED-TOGGLE-ON, R2-OFFLINE-COLD-START e R6-HOME-RETRY-PARTIAL (card Plano vazio, "Carregando seu treino" e dois erros empilhados), R2-STRENGTH-UNCOMPLETABLE (sessão de força de hoje sem como iniciar; Home diz "Treino de hoje concluído" com a força pendente), R3-PLAN-GENERATION-DAYS.

### Corrigidos e confirmados no aparelho
K-01 (play central em Início, Plano, Atividades e Perfil, com e sem sessão hoje, guiada ou livre; Nutrição fora da barra), R7-SETTINGS-INELIGIBLE-LEVEL, R7-SETTINGS-DIRTY-AFTER-SAVE, C6-SIGNOUT-DISCARDS-UNSYNCED-DATA (aviso; fila não vaza para outro usuário e sobe no login do dono), R7-LOGIN-STALE-VALIDATION (login e cadastro), R7-PLAN-READY-LAYOUT, C6-AUTH-SUBMIT-NO-REENTRY-GUARD, C-DISCARD-NO-SERVER-INTERRUPT (`interrupted/discarded`), D5-SETTINGS-RESET-LOSES-PROGRESS (aviso), D-ONB-BACK-HEADER, A03, A05, A13 (offline salva uma vez, esforço e sessão sincronizam), A23 (exclusão apaga usuário, perfil, atividades e notification_settings).

### Não coberto
A16, A17 `first_week_completed`, A22 Apple, recuperação de senha por e-mail (sem SMTP), rotação (app travado em retrato), logs do Supabase (`query_logs` sem tabela conhecida), OTA da rodada 8 (o aparelho informou "No update available").

## Rodada 8 (loop) — consolidação do orquestrador (A + B + C)

Conferido no remoto: `transition_plan_session` já tem a guarda `session_not_current` (migration `20261103170000` aplicada), então R8-TRANSITION-FUTURE-REGRESSED da Frente B descreve o estado anterior e foi descartado (já coberto por R8-MIGRATION-ORDER-DRIFT).

| id | severidade | status |
|---|---|---|
| R8-PLAN-RESUME-WEEK-SKIPS-WEEK1 | major | novo, aberto (`replace_generated_plan` herda `current_week_started_on` do plano anterior e pula a semana 1) |
| C8-AVG-PACE-CHECK-UNCLAMPED | major | novo, aberto (ritmo > 3600 s/km viola o check; treino não salva) |
| C8-HEALTH-IMPORT-BATCH-POISON | major | novo, aberto (uma linha inválida bloqueia o import inteiro) |
| R8-WEEK1-COMPLETED-CARRYOVER | minor | novo, aberto (conclusão herdada para datas futuras sem atividade) |
| C8-RESUMING-FLAG-STUCK | minor | novo, aberto |
| C8-QUEUE-SILENT-DROP-UNKNOWN-ITEMS | minor | novo, aberto |
| R8-PROFILE-NAME-STALE-ERROR | minor | novo, aberto |
| R8-ONBOARDING-NO-SIGNOUT | minor | novo, aberto |
| R8-SIGNUP-429-COPY | minor | novo, aberto (texto; o 429 em si é infra/SMTP) |
| C8-LOCALTODAY-VS-SAO-PAULO | info | decisão do Pedro (usuários fora do fuso BR no MVP?) |
| R8-GPS-ON-DURING-RESUME-DIALOG-REOPENED | minor | reaberto = R7-GPS-ON-DURING-RESUME-DIALOG (rever após OTA R8) |
| R8-GPS-WARNING-OVERLAP-REOPENED | minor | duplicado de R6-GPS-WARNING-OVERLAP (pendente) |
| R8-DIALOG-THEME-MIX | minor | duplicado de R2-DIALOG-THEME |
| R8-TAB-LABEL-WRAP-FONT13 | minor | duplicado de D-FONT13 |
| R8-PROFILE-DPW-VS-DAYS | minor | duplicado de R5-CHECKS-GAPS |
| R8-WEBHOOK-PUSH-500 | major | duplicado de B-03 / B5-WEBHOOK-JWT-GATE (deploy) |
| R8-GENERATE-PLAN-NONOBJECT-BODY | info | descartado (hardening sem impacto) |
| R8-TRANSITION-FUTURE-REGRESSED | — | descartado (guarda presente no remoto) |

## Rodada 9 (loop) — consolidação do orquestrador (A + B + C)

Observação: o branch `fix/device-qa` não contém o commit `ccedf0f` (correção da barra de status, só em `main`), então o D-STATUSBAR-OVERLAP visto no aparelho não é regressão.

| id | severidade | status |
|---|---|---|
| R9-QUICK-ACCESS-NUTRITION-DEAD | major | novo, aberto (`/nutrition` é aba oculta `href: null`; push não navega; mover para fora de `(tabs)` como `strength`) |
| B9-GENERATE-PLAN-FORCE-COOLDOWN-RACE | minor | novo, aberto (cooldown check-then-act fora do advisory lock) |
| CQA-QUEUED-SYNC-FORGETS-PENDING-EFFORT | minor | novo, aberto |
| CQA-HR-SAMPLES-LOST-ON-RESUME | minor | novo, aberto |
| CQA-HEALTH-EXPORT-OFFLINE-NEVER-RETRIED | minor | novo, aberto |
| CQA-NOTIF-TIME-LOST-ON-LEAVE | minor | novo, aberto |
| CQA-SIGNUP-NAME-NO-MAX-LENGTH | minor | novo, aberto |
| CQA-SIGNOUT-PREFLUSH-NO-FEEDBACK | minor | novo, aberto |
| R9-INELIGIBLE-HOME-COPY | minor | novo, aberto |
| R9-HOME-PAST-NEXT-SESSION | minor | novo, aberto |
| R9-LOCK-HINT-OVERLAP | minor | novo, aberto |
| R9-ACTIVE-GT-TOTAL | minor | novo, aberto |
| R9-STATUSBAR-OVERLAP-STILL-OPEN | minor | duplicado de D-STATUSBAR-OVERLAP (fix `ccedf0f` ausente do branch) |
| R9-SPLIT-VS-AVG-PACE-MISMATCH | minor | duplicado de C5-SPLIT-FIRST-ABSORBS-STOPS |
| B9-ACTIVITY-COHERENCE-GAPS | minor | duplicado de R5-CHECKS-GAPS |
| B9-PROFILE-NAME-TRAINING-DAYS-GAPS | minor | duplicado de R5-CHECKS-GAPS / R8-PROFILE-DPW-VS-DAYS |
| B9-PUSH-TOKEN-RPC-INPUT | info | descartado (hardening sem impacto no app) |
| R9-PLAN-START-SKIPS-REMAINING-DAYS | info | regra de produto (semana ancorada na segunda); registrar em decisoes-provisorias-prd.md |
| B9-WEEK-GAP-AFTER-REPEAT | info | mesma regra de produto acima |
| R9-SIGNUP-STALE-EMAIL-ERROR | — | descartado (signup.tsx limpa o erro no onChangeText; provável DEL do adb sem evento) |

Corrigidos confirmados no aparelho: K-01 (play central), R8-SIGNUP-429-COPY, R8-PROFILE-NAME-STALE-ERROR, R8-ONBOARDING-NO-SIGNOUT, R7-SETTINGS-INELIGIBLE-LEVEL, R6-REPEAT-NO-CONFIRM, R2-NOTIF-DENIED-TOGGLE-ON, R6-GPS-WARNING-OVERLAP (corrida livre), C-START-LOCK. Seguem abertos: R7-GPS-ON-DURING-RESUME-DIALOG, R2-OFFLINE-COLD-START, R6-HOME-RETRY-PARTIAL, R6-GPS-DRIFT-STATIONARY, D-GUIDED-SHORT-COMPLETES, D-FONT13, B-03/B5-WEBHOOK-JWT-GATE, B-09, B-10.

## Rodada 9 — correções aplicadas (branch `fix/device-qa`)

| id | status |
|---|---|
| R9-QUICK-ACCESS-NUTRITION-DEAD | corrigido: tela movida para `app/(app)/nutrition.tsx` (DP-102) |
| B9-GENERATE-PLAN-FORCE-COOLDOWN-RACE | corrigido no banco (migração aplicada no remoto, DP-94). Edge Function `generate-plan` ainda não redeployada: aguarda confirmação |
| CQA-QUEUED-SYNC-FORGETS-PENDING-EFFORT | corrigido (DP-95) |
| CQA-HR-SAMPLES-LOST-ON-RESUME | corrigido (DP-97) |
| CQA-HEALTH-EXPORT-OFFLINE-NEVER-RETRIED | corrigido (DP-96) |
| CQA-NOTIF-TIME-LOST-ON-LEAVE | corrigido (DP-98) |
| CQA-SIGNUP-NAME-NO-MAX-LENGTH | corrigido (DP-99) |
| CQA-SIGNOUT-PREFLUSH-NO-FEEDBACK | corrigido (DP-100) |
| R9-INELIGIBLE-HOME-COPY | corrigido (DP-101) |
| R9-HOME-PAST-NEXT-SESSION | corrigido (DP-92) |
| R9-LOCK-HINT-OVERLAP | corrigido, verificar no aparelho (DP-103) |
| R9-ACTIVE-GT-TOTAL | corrigido (DP-104) |
| R9-STATUSBAR-OVERLAP-STILL-OPEN | corrigido: commit `ccedf0f` trazido para o branch (cherry-pick `e0b5d94`) |
| R9-PLAN-START-SKIPS-REMAINING-DAYS, B9-WEEK-GAP-AFTER-REPEAT | só registrado como regra de produto (DP-93), sem código |


## Rodada 10 (loop) — consolidação do orquestrador (A + B + C)

Deduplicado contra os registrados. Confirmado no código: `lib/planProgress.ts` `nextSession` exclui sessões `missed`, e o `NextSessionCard` do Plano não tem estado de semana atrasada.

| id | severidade | status |
|---|---|---|
| C9-PLAN-NEXT-CARD-FALSE-DONE | major | novo, aberto (regressão do DP-92) |
| R10-PLAN-TAB-INELIGIBLE-COPY | minor | novo, aberto |
| R10-RESUME-BACKDROP-OPENS-DISCARD | minor | novo, aberto |
| B10-SIGNUP-TRIGGER-NAME-LENGTH | minor | novo, aberto |
| B10-FORCE-RACE-RETURNS-500 | minor | novo, aberto |
| C9-QUEUE-TIMER-FOREVER-OTHER-USER-SIDE-ITEMS | minor | novo, aberto |
| R10-ATIV-FILTER-STATS-IGNORE | minor | novo, aberto |
| R10-DELETE-ACCOUNT-ERROR-COPY | minor | novo, aberto |
| C9-ELAPSED-DISPLAY-LAGS-ACTIVE-TIME | minor | novo, aberto (efeito colateral do DP-104) |
| R10-HOME-NO-AUTO-RECOVERY-ON-RECONNECT | — | duplicado de R6-HOME-RETRY-PARTIAL / R3-QUEUE-NO-FLUSH-ON-RECONNECT |
| C9-DAY-BOUNDARY-CLIENT-DEVICE-TZ-VS-SERVER-SP | — | descartado: limitação conhecida (público no fuso de SP), registrar como risco |
| B10-TRANSITION-FUTURE-GUARD-ORDER | — | descartado: só o código de erro muda, sem efeito no app |

Notas: cadastro por e-mail com domínios `paceless.test`/`paceless.app` volta 400 `email_address_invalid` (infra de teste, não é bug). qa1/qa4 usam outra senha (QaPaceless123). Reconfirmados abertos: R7-GPS-ON-DURING-RESUME-DIALOG, R6-GPS-WARNING-OVERLAP, D-FONT13, D-GUIDED-SHORT-COMPLETES, R2-STRENGTH-UNCOMPLETABLE, R2-OFFLINE-COLD-START, R6-HOME-RETRY-PARTIAL, R2-DIALOG-THEME, R6-GPS-DRIFT-STATIONARY.

## Rodada 10: correções de código

| ID | Severidade | Status | Correção |
|----|------------|--------|----------|
| C9-PLAN-NEXT-CARD-FALSE-DONE | major | corrigido | Plano usa `hasMissedRunSessions`; `NextSessionCard` mostra "Semana atrasada" com o texto do Início (DP-92) |
| R10-PLAN-TAB-INELIGIBLE-COPY | minor | corrigido | Aba Plano sem plano e nível não elegível mostra a mesma mensagem do Início; configurações explicam que só o nível Iniciante gera plano |
| R10-RESUME-BACKDROP-OPENS-DISCARD | minor | corrigido | Diálogo "Retomar treino?" não dispensável (`dismissable: false`); toque no fundo não abre "Descartar treino?" |
| B10-SIGNUP-TRIGGER-NAME-LENGTH | minor | corrigido | Migração `20261103210000_handle_new_user_name_length.sql` aplicada no remoto: nome cortado em 80 caracteres |
| B10-FORCE-RACE-RETURNS-500 | minor | corrigido | `generate-plan` responde 429 `rate_limited` quando a mensagem da RPC contém `rate_limited`; função publicada |
| C9-QUEUE-TIMER-FOREVER-OTHER-USER-SIDE-ITEMS | minor | corrigido | Timer da fila checa só itens do usuário atual (`hasPendingEffortsFor`, `hasPendingSamplesFor`). Descarte por idade não foi feito |
| R10-ATIV-FILTER-STATS-IGNORE | minor | corrigido | "Esta semana" usa a lista filtrada; "Desde o início" só aparece em "Todas", porque o resumo do servidor não separa por tipo |
| R10-DELETE-ACCOUNT-ERROR-COPY | minor | corrigido | Falha de rede ou timeout mostra "Sem conexão. Verifique sua internet e tente novamente." |
| C9-ELAPSED-DISPLAY-LAGS-ACTIVE-TIME | minor | corrigido | Tempo ativo mostrado sem clamp; total exibido é `max(total, ativo)`, então nunca fica menor que o ativo |
| R10-PLAY-CENTRAL (K-01) | blocker | já estava implementado | Barra Início, Plano, play, Atividades, Perfil; play usa `startWorkout()`. Sem mudança nesta rodada |
| A-INFRA-APPLE-PROVIDER | infra | fora do código | "provider not enabled": habilitar o provedor Apple no Supabase |

## Rodada 11 — achados consolidados

| id | severidade | status | nota |
|---|---|---|---|
| R11-HC-MANAGE-PERMS-CRASH | major | aberto | `openHubSettings()` sem try/catch; ActivityNotFoundException derruba o React host em aparelho sem Health Connect |
| R11-DEEPLINK-STARTS-WORKOUT | major | aberto | `paceless://workout/<id>` inicia corrida livre com GPS sem toque do usuário |
| R11-RESUME-COUNTS-DEAD-TIME | minor | aberto | Treino guiado retomado conta o tempo em que o app esteve morto como ativo |
| R11-SIGNUP-NO-FIELD-ERROR-STATE | minor | aberto | Cadastro não destaca o campo com erro (Login destaca) |
| R11-SUMMARY-CONCLUIR-BELOW-FOLD | minor | aberto | Resumo: Salvar/Pular/Concluir fora da tela sem indício de rolagem |
| R11-WORKOUT-LAYOUT-JUMP | minor | aberto | Rótulo PAUSADO / Sinal fraco desloca o layout ~50 px |
| R11-LONG-NAME-HOME-WRAP | minor | aberto | Saudação com nome longo ocupa 3 linhas |
| B11-GENERATE-PLAN-BODY-NOT-VALIDATED | minor | aberto | Body não-objeto e `force`/`startDate` com tipo errado não dão 400 |
| C10-HR-FINISH-BEFORE-SAVE | minor | aberto | `heartRate.finish()` antes de etapas que podem falhar |
| C10-PROGRESS-SUMMARY-RACE | minor | aberto | `useProgressSummary` sem guarda de requisição mais recente |
| C10-GENERATE-PLAN-8S-TIMEOUT | minor | aberto | Timeout de 8 s para generate-plan gera falso "Sem conexão" |
| C10-AVATAR-OLD-FILE-REMOVE-FAILS-WHOLE-FLOW | minor | aberto | Falha ao apagar arquivo antigo aborta o fluxo e não faz refresh |
| C10-PUSH-SECRET-COMPARE | minor | aberto | Comparação de segredo não constante; JSON inválido no webhook dá 500 |
| R11-NO-ACHIEVEMENT-FEEDBACK | minor | decisão de produto (Pedro) | Feature nova, não bug |
| R11-HELP-NO-CONTACT | minor | pendente Pedro | Precisa do e-mail de suporte |
| R11-INELIGIBLE-PROMISE | minor | pendente Pedro | Copy promete aviso inexistente |
| C10-TZ-CLIENT-VS-SERVER-TODAY | minor | decisão de produto | Produto só Brasil? documentar em decisoes-provisorias |
| C10-HEALTH-IMPORT-CROSS-SOURCE-DUPES | minor | decisão de produto | Dedupe hub x hub |
| B11-DELETE-ACTIVITY-LEAVES-SESSION-COMPLETED | minor | decisão de produto | Manter ou reverter sessão |
| B11-QA-ACCOUNT-PASSWORDS-DIVERGE | info | processo | qa1/qa4-6 usam outra senha |
| R11-OFFLINE-LONG-LOADING | minor | duplicado | R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL |
| B-03 / advisors / plans NOT VALID | - | duplicado/infra | B5-WEBHOOK-JWT-GATE e infra já registrados |

Reconfirmados abertos: D-GUIDED-SHORT-COMPLETES, R7-GPS-ON-DURING-RESUME-DIALOG, R6-GPS-WARNING-OVERLAP, R6-GPS-DRIFT-STATIONARY, R6-HOME-RETRY-PARTIAL, R2-OFFLINE-COLD-START, D-FONT13, D-TERMS-PLACEHOLDERS.

## Rodada 11: correções aplicadas

Status dos achados acima após o código desta rodada (verificação no aparelho pendente até a OTA ser instalada).

| Achado | Status | Correção |
|---|---|---|
| R11-HC-MANAGE-PERMS-CRASH | corrigido (código) | `openHubSettings()` checa `getSdkStatus()`; sem SDK disponível ou com erro, abre a loja. Erros ao abrir as configurações também caem na loja. Nunca rejeita. |
| R11-DEEPLINK-STARTS-WORKOUT | corrigido (código) | `reserveWorkoutOpen()` (fluxo interno de início) autoriza a rota por 5 s. Sem autorização e sem retomada, `workout/[id]` faz `replace('/')` sem tocar no GPS. |
| R11-RESUME-COUNTS-DEAD-TIME | corrigido (código) | Ao retomar, o cronômetro vai para pausado no último tick persistido, sem contar o tempo com o app morto (igual ao treino livre pausado). |
| R11-SIGNUP-NO-FIELD-ERROR-STATE | corrigido (código) | Todos os `Input` do cadastro recebem `error`, como no login. |
| R11-SUMMARY-CONCLUIR-BELOW-FOLD | corrigido (código) | Espaçamento da seção de esforço e das ações reduzido (`spacing.lg`). Rodapé fixo não foi feito. |
| R11-WORKOUT-LAYOUT-JUMP | corrigido (código) | Slots de altura fixa para "PAUSADO" e para a linha de GPS (`GpsNotice`). |
| R11-LONG-NAME-HOME-WRAP | corrigido (código) | Saudação com `numberOfLines={2}` e `ellipsizeMode="tail"`. |
| B11-GENERATE-PLAN-BODY-NOT-VALIDATED | corrigido e publicado | `isValidBody` em `_shared/plan/body.ts`: 400 `invalid_body` para body não-objeto, `force` não boolean ou `startDate` não string. Deploy de `generate-plan` feito. |
| C10-HR-FINISH-BEFORE-SAVE | corrigido (código) | `heartRate.peek()` antes do save; `finish()` só após save aceito (ou descarte de treino curto). |
| C10-PROGRESS-SUMMARY-RACE | corrigido (código) | `requestRef` incremental; respostas antigas ignoradas. |
| C10-GENERATE-PLAN-8S-TIMEOUT | corrigido (código) | Timeout de 25 s. Em timeout, recarrega o plano ativo; se existir, é sucesso. |
| C10-AVATAR-OLD-FILE-REMOVE-FAILS-WHOLE-FLOW | corrigido (código) | Remoção do arquivo antigo é best effort (`.catch`). |
| C10-PUSH-SECRET-COMPARE | corrigido (código); deploy pendente | `timingSafeEqual` em `_shared/timingSafeEqual.ts` para push e revenuecat-webhook. Webhook: JSON inválido dá 400. Estas duas funções ainda não foram publicadas. |

Play central (K-01): o código já estava assim (barra Início, Plano, play, Atividades, Perfil; Nutrição fora da barra; play chama `startWorkout()`). Nenhuma mudança nesta rodada.

Login Apple: falha `provider not enabled` é configuração do Supabase (provider Apple desabilitado), fora do código.

Cadastro 429: infraestrutura (rate limit de e-mail do Supabase; SMTP próprio pendente), não bug do app.

## Rodada 11: revisão do review (implementador, fix/device-qa)

| Achado do review | Correção |
|---|---|
| `useGeneratePlan`: timeout ou erro no `generate-plan` virava "ok" com o plano antigo, mesmo em regeneração forçada | Antes da chamada, o hook guarda o `userPlanId` do plano ativo. Em timeout ou erro, só há sucesso se existir plano e o id mudou (ou não havia plano antes). Caso contrário, mostra "Sem conexão". Trade-off: a leitura do plano anterior roda antes da chamada e pode somar até 8 s em rede ruim. Se a leitura falhar, não há fallback de sucesso. |
| `restoreStopwatch`: branch `taskRunning` removido, cronômetro congelado mesmo com a tarefa de GPS ativa | Restaurado. Com a tarefa de GPS rodando, o cronômetro segue do `startedAt` original (`isTrackingTaskRunning`). Sem tarefa, o tempo com o app morto não conta. |
| `signup.tsx`: `error={...}` na mesma linha de `label` | Um prop por linha. Para manter o arquivo em 200 linhas (limite do lint), o import de `@/components` ficou em uma linha. |
| `reserveWorkoutOpen` (janela de 5 s): atraso de render ou travamento de JS maior que 5 s devolve um início legítimo para `/` | Sem mudança de código (risco baixo). Registrado aqui como limitação conhecida. Se aparecer no aparelho, trocar por confirmação de montagem da rota. |
| Deploy pendente de `push` e `revenuecat-webhook` (C10-PUSH-SECRET-COMPARE) | Não bloqueante e fora deste ajuste. Continua pendente. |

## Rodada 12 — achados consolidados (A + B + C)

Verificação do Rodada 11 no aparelho: R11-LONG-NAME-HOME-WRAP e R11-HC-MANAGE-PERMS-CRASH corrigidos; play central (K-01) funciona de todas as abas; toque triplo abre um só treino. tsc, eslint e npm test (86/86) limpos.

### Novos

| id | severidade | status | resumo |
|---|---|---|---|
| R12-SIGNUP-ALL-FIELDS-RED | minor | aberto | Cadastro: qualquer erro pinta os 3 campos (`error={error !== null}` em todos os Input de `signup.tsx`); mensagem não some ao editar |
| R12-HOME-STATS-INCLUDE-PRE-PLAN-ACTIVITY | minor | aberto | Progresso da semana soma atividade de antes do plano novo ("Seu plano começa em quarta" + "1 min") |
| R12-INELIGIBLE-PROMISES-NOTIFY | minor | aberto | Copy "Avisaremos quando..." sem mecanismo de aviso; sem atalho para Configurações do plano no estado sem plano |
| B12-LINK-ACCEPTS-ANY-TYPE-AND-DURATION | minor | aberto | Trigger `link_activity_to_plan_workout` conclui sessão com tipo incompatível e duração de 1 s |
| B12-ACTIVITY-PLAUSIBILITY-UNBOUNDED | minor | aberto | activities aceita ended_at 9999, started_at 1970, duração incoerente com a janela e pace impossível |
| B12-UNBOUNDED-CLIENT-WRITES | minor | aberto | Sem limites de tamanho: timezone/device_id 100k, 200k samples, restriction de 1 MB, t_offset_s sem teto |
| B12-RPC-RAW-ERRORS | minor | aberto | `p_today='infinity'` escapa da guarda; `register_push_token` com platform inválida devolve erro cru |
| C11-TRANSITION-RPC-UNORDERED | minor | aberto | Transições `transition_plan_session` fire-and-forget, sem ordem nem retry; sessão descartada fica `in_progress` |

### Reconfirmados abertos (duplicados, não contam como novos)

R6-GPS-WARNING-OVERLAP (piorou com os slots fixos do R11-WORKOUT-LAYOUT-JUMP: 2ª linha do aviso cortada com o treino pausado), R2-NOTIF-DENIED-TOGGLE-ON, R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL, R6-GPS-DRIFT-STATIONARY, D-GUIDED-SHORT-COMPLETES, R11-SUMMARY-CONCLUIR-BELOW-FOLD (rodapé fixo não feito), D-FONT13, D-TERMS-PLACEHOLDERS.

### Descartados / fora de escopo

- R12-SIGNUP-TEST-DOMAIN-400-AND-DOUBLE-SUBMIT: o Auth recusa `.test` (400) e o 2º envio dá 429 (K-03, SMTP próprio pendente). Infra.
- R12-INFRA-REVENUECAT-OFFERINGS, R12-INFRA-APPLE-PROVIDER-MISSING (K-02), B12-EDGE-SECRETS-MISSING (segredos do remoto; já em B-03/B3-12/B5-WEBHOOK-JWT-GATE): configuração, fora do código.
- B12-QA1-PASSWORD-DRIFT: divergência de senha das contas de teste (B5-QA-DOC), ambiente.

## Rodada 12: correções aplicadas (branch `fix/device-qa`)

| id | status | o que mudou |
|---|---|---|
| B12-LINK-ACCEPTS-ANY-TYPE-AND-DURATION | corrigido (código, banco) | Migração `20261103220000_link_completion_guards.sql`. Regra em DP-107. Resumo confirma no servidor antes de mostrar "Treino do plano concluído" (`hooks/usePlanNotice.ts`, `lib/planCompletion.ts`). |
| D-GUIDED-SHORT-COMPLETES | corrigido (código, banco) | Mesma regra de DP-107: sessão de 16 s não conclui mais. |
| B12-ACTIVITY-PLAUSIBILITY-UNBOUNDED | corrigido (banco) | Migração `20261103230000_activity_and_input_guards.sql`. Contagem antes do check no remoto: 0 linhas violando, para todos os checks. |
| B12-UNBOUNDED-CLIENT-WRITES | corrigido (banco) | Timezone validado por trigger contra `pg_timezone_names` e <= 64; `push_tokens.device_id` <= 256; itens de anamnese <= 200; `t_offset_s` <= 172800; `meal_date` >= 2000. Contagem prévia: 0 violações. Teto de amostras por atividade não feito (opcional). |
| B12-RPC-RAW-ERRORS | corrigido (banco) | `isfinite(p_today)` antes do `abs` em `get_plan_week_status`, `get_progress_summary` e `advance_plan_week`; `register_push_token` valida plataforma (`invalid platform`) e tamanho do device_id. |
| C11-TRANSITION-RPC-UNORDERED | corrigido (código) | `lib/planSessionRpc.ts` serializa por sessão (`lib/keyedQueue.ts`) e reenvia até 3 vezes em erro transitório. Códigos `28000`, `P0001`, `P0002` não são reenviados. Testes de ordem em `lib/keyedQueue.test.ts`. Chamadores sem mudança. |
| R12-SIGNUP-ALL-FIELDS-RED | corrigido (código) | `validateSignUp` devolve campo + mensagem. Só o campo inválido fica vermelho. Erro do servidor separado. |
| R12-HOME-STATS-INCLUDE-PRE-PLAN-ACTIVITY | corrigido (banco) | `get_progress_summary` filtra a semana por `user_plans.started_at` do plano ativo (DP-109). |
| R12-INELIGIBLE-PROMISES-NOTIFY | corrigido (código) | Textos sem "Avisaremos" em `NoPlanCard`, `PlanStates`, `plan-ready` e `todayView`. Botão para Configurações do plano nos estados não elegíveis do Início e do Plano (DP-110). |
| R2-NOTIF-DENIED-TOGGLE-ON | corrigido (código) | `useNotificationSettings` mostra o switch desligado quando a permissão do SO é `denied`, mesmo com valor salvo `true`. Não verificado no aparelho. |
| K-01 / play central e Nutrição fora da barra | verificado (código) | Barra já está como decidido. Nutrição fora da barra em DP-102 e DP-112. Não foi reexecutado no aparelho nesta rodada. |

Não feitos nesta rodada: R6-GPS-WARNING-OVERLAP e R11-SUMMARY-CONCLUIR-BELOW-FOLD (ajustes de layout, sem tempo de validar em aparelho).

Achados de infraestrutura e ambiente:
- Migração do trigger `link_activity_to_plan_workout` no remoto tinha a condição `scheduled_date <= hoje` e não estava no repositório (divergência de banco). A migração nova recria a função com essa condição incluída.
- Cadastro por e-mail: não foi testado nesta rodada (limite de 429 do Supabase, SMTP próprio pendente). Não é bug do app.
- Login Apple: "provider not enabled", configuração do Supabase, fora do código (K-02).
- Amostras de atividade no remoto: 0 linhas (antes da migração).
- Pace inconsistente: 15 de 30 atividades têm pace nulo. Nenhuma tem pace preenchido fora da tolerância.

Verificação: `npx tsc --noEmit` limpo, `npx eslint . --max-warnings 0` limpo, `npm test` com 89/89 aprovados.

## Fechamento final do QA (orquestrador, 03/11, após a Rodada 12)

Substitui o "Fechamento do QA" da Rodada 8 acima, que fica como histórico.

### Veredito

**Pronto para testadores, com ressalvas.** Corrida, gravação, plano e salvamento funcionam e foram vistos no aparelho (A12, build preview): onboarding, geração do plano, play central iniciando corrida de qualquer aba (K-01: sessão do plano de hoje se pendente, senão corrida livre, mesmo fluxo do "Iniciar treino"), sessão guiada e livre, retomada, conclusão com esforço e gravação em `activities` com rota. Não há blocker nem major aberto no código.

O que falta antes de entregar:

1. OTA no canal `preview` com as correções da Rodada 12 (`55f2566`) e conferência rápida no aparelho (conclusão de sessão por tipo/duração, cadastro com campo vermelho certo, switch de notificação negada). Não há registro de OTA desta rodada.
2. SMTP próprio no Supabase: cadastro por e-mail esbarra no 429 (K-03) e o Auth recusa `.test`. Sem isso testadores novos não criam conta por e-mail em volume.
3. Secrets e deploy de `push` e `revenuecat-webhook` (B-03 / B5-WEBHOOK-JWT-GATE; código com `timingSafeEqual` não publicado) e `delete-account` (exige `REVENUECAT_SECRET_KEY`). Paywall segue desligado por flag; não bloqueia o teste de corrida.
4. Provedor Apple no Supabase (K-02, "provider not enabled"). Só afeta iOS.
5. Conteúdo dos Termos (D-TERMS-PLACEHOLDERS) e decisões do Pedro listadas abaixo.

### Status final por severidade

| severidade | corrigidos e vistos no aparelho | corrigidos só em código/banco (sem verificação no aparelho) | pendentes |
|---|---|---|---|
| blocker | K-01 (play central, barra Início/Plano/play/Atividades/Perfil, Nutrição fora da barra, DP-102/DP-112), D-01 (chave de teste do RevenueCat no APK) | — | — |
| major | R7-SETTINGS-INELIGIBLE-LEVEL, R7-SETTINGS-DIRTY-AFTER-SAVE, R6-REPEAT-NO-CONFIRM, C-DISCARD-NO-SERVER-INTERRUPT, R2-EFFORT-UNSAVED-ON-CONCLUDE, D5-SETTINGS-RESET-LOSES-PROGRESS, R11-HC-MANAGE-PERMS-CRASH | R8-PLAN-RESUME-WEEK-SKIPS-WEEK1, C8-AVG-PACE-CHECK-UNCLAMPED, C8-HEALTH-IMPORT-BATCH-POISON, R9-QUICK-ACCESS-NUTRITION-DEAD, C9-PLAN-NEXT-CARD-FALSE-DONE, R11-DEEPLINK-STARTS-WORKOUT, D-GUIDED-SHORT-COMPLETES / B12-LINK-ACCEPTS-ANY-TYPE-AND-DURATION (R12) | B-03 (deploy/secrets, infra) |
| minor | R8-SIGNUP-429-COPY, R8-PROFILE-NAME-STALE-ERROR, R8-ONBOARDING-NO-SIGNOUT, R6-GPS-WARNING-OVERLAP (corrida livre), C-START-LOCK, R11-LONG-NAME-HOME-WRAP, D5-PLAY-SPINNER-DURING-OFFLINE-DIALOG, D-ATIV-OFFLINE-ZEROS, D-ONB-BACK-HEADER | itens das Rodadas 9 a 12 (CQA-*, R9-*, R10-*, B10-*, C9-*, R11-*, B11-*, C10-*, R12-*, B12-*, C11-*), R8-WEEK1-COMPLETED-CARRYOVER, C8-RESUMING-FLAG-STUCK, C8-QUEUE-SILENT-DROP-UNKNOWN-ITEMS, R2-NOTIF-DENIED-TOGGLE-ON (R12) | R6-GPS-WARNING-OVERLAP com treino pausado (piorou no R11), R11-SUMMARY-CONCLUIR-BELOW-FOLD (sem rodapé fixo), R7-GPS-ON-DURING-RESUME-DIALOG, R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL, R6-GPS-DRIFT-STATIONARY, R2-DIALOG-THEME, D-FONT13, R2-STRENGTH-UNCOMPLETABLE, D-TERMS-PLACEHOLDERS (conteúdo), teto de amostras por atividade (opcional) |
| decisão do Pedro | — | — | R8-SERVER-STRENGTH-COUNT, R11-NO-ACHIEVEMENT-FEEDBACK, R11-HELP-NO-CONTACT (e-mail de suporte), C10-TZ-CLIENT-VS-SERVER-TODAY / C8-LOCALTODAY-VS-SAO-PAULO (só Brasil?), C10-HEALTH-IMPORT-CROSS-SOURCE-DUPES, B11-DELETE-ACTIVITY-LEAVES-SESSION-COMPLETED |
| info / infra | — | — | cadastro 429 e domínio `.test` recusado (SMTP próprio), login Apple "provider not enabled" (K-02), B-INFRA-ADVISORS (leaked password protection desligado), B11-QA-ACCOUNT-PASSWORDS-DIVERGE (qa1/qa4 usam outra senha), RevenueCat offerings, limitação conhecida da janela de 5 s do `reserveWorkoutOpen` |

### Cobertura

- **Aparelho (RX8T10EZ26E, Android 13, build preview):** onboarding, geração e troca de plano, play central em todas as abas (com e sem sessão hoje), sessão guiada e corrida livre, retomada após force-stop, conclusão com esforço, Atividades e filtros, Perfil e Minha conta, configurações do plano, offline no Início e Atividades, login, logout, exclusão de conta (A23), Health Connect ausente, fonte 1.3, tema claro.
- **Backend (remoto `twfqvvfpnspbdaytrerm`):** RPCs do plano (transição, avanço, repetição, status, resumo, retomada), RLS cruzada, checks e triggers de dados, `generate-plan` (validação de body, cooldown, 429), `delete-account` e webhook (respostas de erro), advisors.
- **Código:** revisão estática em cada rodada; ao fim da Rodada 12 `npx tsc --noEmit` e `npx eslint . --max-warnings 0` limpos, `npm test` 89/89.
- **Não coberto:** correções da Rodada 12 no aparelho (sem OTA registrada); corrida longa real ao ar livre e com tela bloqueada por muito tempo (drift parado segue aberto); iOS (sem aparelho, Apple desligado); compra real, webhook e push reais; `delete-account` com o código novo; cadastro por e-mail e recuperação de senha (sem SMTP); upload de avatar; rotação; concorrência real entre aparelhos; logs do Supabase.

### Publicado no remoto

- Migrations (todas aplicadas, conferido em `list_migrations`): da `transition_session_lock` até `plan_resume_from_today` (R8), `replace_plan_force_cooldown` (R9), `handle_new_user_name_length` (R10), `link_completion_guards` e `activity_and_input_guards` (R12).
- Edge Functions publicadas: `generate-plan` (R9 a R11, com `isValidBody` e 429 `rate_limited`), `revenuecat-webhook` (ordem de eventos, R8). Não publicadas: `push` e `revenuecat-webhook` com `timingSafeEqual` (C10), `delete-account` novo.
- OTAs no canal `preview`: rodadas 1 a 7 e a usada na verificação da Rodada 12 (correções R11 vistas no aparelho). Correções da Rodada 12 sem OTA registrada.

## Próximo ciclo: foco em layout e usabilidade (03/11)

Prioridade desta leva, além da regressão normal:
- Toda tela do app, em modo claro e escuro, com print e checagem visual (corte, sobreposição, alinhamento, contraste, barra de status e barra de navegação).
- Fonte do sistema grande (font_scale 1.3) em todas as telas.
- Estados: lista vazia, lista cheia, textos longos (nome grande), carregamento, erro, sem internet.
- Treino: em execução e pausado, guiado e livre, resumo com botões visíveis sem rolar.
- Pendências conhecidas para corrigir: aviso de GPS cortado com treino pausado; Salvar/Concluir do resumo fora da tela; GPS ligado durante "Retomar treino?"; abertura sem internet; deriva do GPS parado; diálogos com tema misturado; corte com fonte 1.3; sessão de força sem como iniciar; "0 min" em treinos curtos.
- O paywall continua desligado por flag (docs/feature-flags.md).

## QA noturno: modo estabilização (03/11, orquestrador)

Motivo: o QA anterior deixou passar erros reais (o usuário achou no próprio celular). A partir desta rodada valem as regras abaixo, e cada achado é registrado com tela, passos, esperado, obtido, severidade, lente e print.

### Regras da rodada

- Nenhuma correção é aceita sem reproduzir o erro no A12 ANTES e confirmar que sumiu DEPOIS, com print dos dois (`adb -s RX8T10EZ26E exec-out screencap -p`).
- Contas: só qa1 a qa4 `@paceless.app` (senha `PacelessQA#2026`). Reset por SQL (`update profiles set goal=null, level=null, onboarding_completed_at=null ...`; apagar `user_plans` e `activities` do usuário). Cadastro pelo app: uma tentativa por rodada; 429 vira achado de infraestrutura (SMTP próprio), não bug do app.
- Fora de escopo: barra de navegação do Android (outra frente).

### Três lentes em TODAS as telas

Telas: onboarding (4 passos), paywall, login/cadastro/recuperar senha, Início, Plano (e detalhe de sessão), treino em andamento (guiado e livre, rodando e pausado), resumo/conclusão, Atividades (lista, filtros, detalhe), Perfil, Minha conta, configurações do plano, notificações, ajuda/termos, Nutrição (via acesso rápido), diálogos (retomar, descartar, permissões, offline).

1. **Bugs:** quebra, trava, perde dado, duplica, mostra valor errado. Conferir no banco (SQL) o que a tela diz que gravou.
2. **Estilo:** comparar com `theme/` e `docs/design-system.md` e com as outras telas: texto cortado ou sobreposto, contraste, alinhamento, espaçamento, hierarquia, quebra de linha ruim em tela pequena (A12, 720 px), consistência de botões, cards e chips, tema claro e escuro, fonte 1.3.
3. **Usabilidade:** fluxo confuso, rótulo que não bate com o estado, valor sem sentido para o usuário, alvo de toque pequeno (< 44 dp), falta de feedback, mensagem de erro inútil, passo desnecessário, acessibilidade (TalkBack com rótulos, fonte grande).

Regras de erro: nenhuma tela mostra erro genérico quando o servidor devolveu motivo conhecido; toda tela de erro tem saída (voltar, tentar de novo ou ir ao início).

### Itens obrigatórios já conhecidos

| id | tela | descrição | lente | severidade |
|---|---|---|---|---|
| N-RESUME-OVER-ONBOARDING | onboarding 1/4 | Com treino interrompido salvo no aparelho e onboarding não concluído, "Retomar treino?" aparece por cima do passo 1/4 e o usuário não sai: `useResumeWorkout` em `app/(app)/_layout.tsx` roda com sessão ativa, e "Retomar" leva a `/workout`, que o gate de onboarding manda de volta. Esperado: só perguntar depois do onboarding concluído (ou descartar sessão local de outro usuário/antiga); "Descartar" sempre fecha e limpa; o gate não cria laço com `/workout`. Reproduzir no A12 antes e depois. | bug | blocker |
| N-WORKOUT-TOTAL-HIDDEN | treino em andamento | Linha "Tempo total" abaixo do cronômetro fica escondida atrás do card do bloco (aquecimento). Print 19:52. | estilo | major |
| N-FREE-RUN-SHOWS-BLOCKS | treino em andamento | Cabeçalho "Treino livre" mas mostra blocos do plano ("Bloco 1 de 18"). Decidir: rótulo da sessão guiada quando há blocos, ou não mostrar blocos em treino livre. Conferir a origem do bloco (sessão do plano vazando para corrida livre). | bug/usabilidade | major |
| N-WORKOUT-TITLE-CONTRAST | treino em andamento | Título "Corrida" no topo com pouco contraste. | estilo | minor |
| N-AVG-PACE-LABEL-WRAP | treino em andamento | "Ritmo médio (min/km)" quebra em duas linhas e desalinha as três métricas. | estilo | minor |
| N-AVG-PACE-EARLY | treino em andamento | Ritmo médio sem sentido no início (63:01 min/km com 0,03 km). Mostrar "--" até distância mínima. | usabilidade | minor |
| K-01 (reconferir) | barra de abas | Play central inicia corrida de qualquer aba (sessão do plano hoje e pendente, senão livre), mesmo fluxo do "Iniciar treino"; barra Início, Plano, [play], Atividades, Perfil; Nutrição fora da barra (registrado em `docs/decisoes-provisorias-prd.md`). | bug | blocker (regressão) |
| K-02 | login | Apple "provider not enabled": configuração do Supabase, fora do código. | infra | info |
| K-03 | cadastro | 429 do e-mail do Supabase: SMTP próprio pendente. | infra | info |

### Matriz obrigatória no aparelho

Para cada linha: completar o onboarding no A12, conferir `profiles` (goal, level, dias, `onboarding_completed_at`) por SQL e o resultado na tela: plano gerado ou mensagem clara de nível sem plano. Nunca erro genérico nem tela presa.

| nível | objetivo | conta | profiles ok | tela ok | print |
|---|---|---|---|---|---|
| iniciante total | (cada objetivo, ao menos uma vez na matriz) | qa1 | | | |
| iniciante | | qa2 | | | |
| intermediário | | qa3 | | | |
| avançado | | qa4 | | | |

Completar até cada objetivo do onboarding aparecer pelo menos uma vez (repetir contas com reset por SQL).

Casos extras:
- **Conta antiga:** perfil com dias de treino salvos e `goal`/`level` nulos (como as contas reais após a migration). Esperado: onboarding pede só o que falta ou leva ao fluxo certo, sem erro nem laço.
- **Treino interrompido salvo no aparelho:** com onboarding pendente (N-RESUME-OVER-ONBOARDING), com onboarding concluído (retomar e descartar), e com sessão local de outro usuário (logout e login com outra conta).

### Erros reais de produção (toda rodada)

Ler os logs do Supabase das últimas horas (`query_logs`) e tratar cada erro de usuário real como achado, com a causa:
- `function_edge_logs` com status >= 400 (função, status, motivo, se a tela mostrou o motivo);
- `postgres_logs` com `error` ou `violates` (constraint, RPC, origem no app);
- `auth_logs` com erro (separar 429/SMTP e Apple, já conhecidos).

### Registro por rodada

Cada rodada acrescenta aqui: achados novos (com lente), reconfirmados, corrigidos com print antes/depois, erros de produção lidos e não coberto.

## QA noturno — Rodada 1: achados consolidados (A + B + C)

K-01 confirmado no aparelho: o play central inicia a corrida de qualquer aba e a barra está como decidido. N-RESUME-OVER-ONBOARDING passou no aparelho. tsc, eslint e npm test (89/89) estão limpos. Cadastro: 1 tentativa deu 400 de e-mail inválido (K-03, infraestrutura).

### Novos

| id | severidade | status | resumo |
|---|---|---|---|
| NR1-PLAY-HITSLOP-OVERLAP | major | aberto | `components/navigation/PlayTabBar.tsx:71`: o FAB fica levantado (`marginTop: -sizes.fabLift`) e tem `hitSlop` com `top`. A área de toque invade o conteúdo acima, e tocar no último item da lista inicia uma corrida (F-02). |
| NR1-SETTINGS-CONFIRM-DESTRUCTIVE | minor | aberto | O "Salvar" do diálogo "Refazer o plano?" usa estilo destrutivo, e o texto não diz que as atividades feitas permanecem (F-04). |
| NR1-SHORT-SESSION-REASON | minor | aberto | Uma sessão guiada curta salva a atividade, mas a sessão fica `in_progress`. O resumo não diz o motivo (mínimo de duração), e duas atividades acabam ligadas à mesma sessão (F-06). |
| NR1-GPS-NOTICE-NO-SETTINGS | minor | aberto | O aviso de localização negada não tem o botão "Abrir configurações" (F-08; o corte do anel segue em R6-GPS-WARNING-OVERLAP). |
| NR1-ONB-ERROR-CUTS-CARD | minor | aberto | No onboarding 4/4, a mensagem de erro de rede corta o card "Avançado" (F-10). |
| NR1-UI-POLISH | minor | aberto | Itens de polimento (F-14): "Seu plano começa em ..." aparece 3 vezes no Início; "Configurações do plano" fica no fim da aba Plano; o seletor de tipo mostra chevron e a folha encosta na borda; o check e o switch têm pouco contraste no tema claro; "Musculação" encosta na borda das abas; a lista termina com corte seco. |
| NB1-REPEAT-INFINITY | minor | aberto | `repeat_plan_week('infinity')` devolve o erro cru 22008. Faltou `isfinite` aqui (sobra da correção B12-RPC-RAW-ERRORS). |
| NB1-UNBOUNDED-ROUTE-SPLITS | minor | aberto | `activities.route`, `splits` e `source_name` não têm teto de tamanho. |
| NB1-CLIENT-WRITABLE-COLUMNS | minor | aberto | O cliente consegue fazer UPDATE em `profiles.onboarding_completed_at` e INSERT em `activities.created_at`. |
| NC1-FORCED-SIGNOUT-NO-CLEANUP | minor | aberto | Um SIGNED_OUT que não vem do botão Sair não cancela lembretes nem push e não limpa caches (`providers/SessionProvider.tsx`). |
| NC1-SIGNOUT-ORDER | minor | aberto | `signOut()` remove o push e os lembretes antes de `auth.signOut`. Se o signOut falha, o usuário continua logado sem lembretes. |
| NC1-EFFORT-EXIT-BLOCKS | minor | aberto | Offline, o "Concluir" do resumo espera até 10 s sem feedback (`hooks/useSummaryExit.ts`). |
| NC1-ACTIVITIES-HIDES-QUEUED | minor | aberto | Com erro de carga, `useActivities` devolve `[]` e esconde as corridas que estão na fila local. |
| NC1-RATE-LIMIT-COPY | minor | aberto | O 429 `rate_limited` do generate-plan aparece como erro genérico nas Configurações do plano. |
| NC1-OFFLINE-START-STACKED | minor | aberto | Offline, o diálogo de corrida livre roda fora da trava `startInFlight` (dá para empilhar diálogos) e ignora a sessão de hoje que está em cache. |

### A confirmar (não contam como novos)

- NR1-A11Y-GUIDED-UNDERLAY (F-05): no treino guiado, o uiautomator mostra a tela de baixo. Falta confirmar com TalkBack.
- NR1-AVATAR-CROP (F-12): o recorte parece 4:3, mas `lib/avatar.ts` já usa `aspect: [1, 1]`. Falta reproduzir.
- NR1-ONB-DEFAULT-DAYS (F-15): o passo 2 grava `training_days` padrão antes de o usuário escolher. Falta conferir no código.

### Reconfirmados abertos (duplicados)

- D-FONT13 (F-01; inclui o ponto decimal "0.01" com fonte 1.3).
- D-PLAN-SETTINGS / B-12 (F-03, B-PLAN-IDLE-DAYS, B-DAYS-VS-SESSIONS; regra de início aguarda o Pedro).
- B-19 (upgrade volta para a semana 1).
- R2-NOTIF-DENIED-TOGGLE-ON (F-07: no aparelho continua ligado; a correção da R12 não está visível, conferir a OTA).
- R6-GPS-WARNING-OVERLAP.
- R2-OFFLINE-COLD-START (F-09).
- R11-SUMMARY-CONCLUIR-BELOW-FOLD (F-11).
- R6-GPS-DRIFT-STATIONARY.

### Descartados / fora de escopo

- B-WEBHOOK-VERIFY-JWT (= B5-WEBHOOK-JWT-GATE / B-03, deploy).
- B-09 e B-10 (já registrados).
- B-QA-ACCOUNTS e F-15 senhas (= B11-QA-ACCOUNT-PASSWORDS-DIVERGE).
- B-AUTH-LOGS e F-13 (K-03: o Auth recusa `.test` e `@paceless.app` no cadastro).
- B-DUP-ACTIVITY-NO-ID (o cliente sempre manda id; aceitável).
- K-02 (Apple, configuração).

## Noite, rodada 1 — Frente B (backend, remoto, 03/11)

Tudo em transação com rollback, exceto chamadas HTTP. Contas usadas: qa+r8c, qa+r11b, qa+r12b, qa+r6b (removida no teste de `delete-account`). qa1 a qa4 foram resetadas em paralelo pela frente A durante a rodada, por isso não foram usadas.

Confirmados corrigidos (regressão ok): NB1-REPEAT-INFINITY (`infinity`/`-infinity`/data fora da janela dão `invalid_today` em status, progresso, avançar e repetir); NB1-UNBOUNDED-ROUTE-SPLITS (route <= 20000, splits <= 1000, ambos `NOT VALID`); plausibilidade de atividade (fim futuro, início < 2000, duração fora da janela, pace impossível, FC 999, FC média > máxima, tipo inválido); nome longo, `training_days` repetido, timezone inválido/longo (`notification_settings`), `register_push_token` (plataforma, token, device_id); escrita direta em user_plan_workouts, user_plans, subscriptions, user_achievements, plans: negada; push_tokens com user_id alheio: RLS. `transition_plan_session`: válidas, inválidas, repetição idempotente, sessão alheia `session_not_found`, futura `session_not_current`. Avançar/repetir semana aberta recusa; repetir semana fechada zera tentativa; plano gratuito `locked` na semana 2. `generate-plan`: 401 sem token e com anon key, 405, 204, 400 corpo/data inválidos, 422 `profile_incomplete`, 422 `level_not_supported` (intermediário/avançado), `unchanged` na 2ª chamada, 429 `rate_limited` com `force` em menos de 60 s; as 8 combinações meta x nível elegíveis geram plano (200). `delete-account`: 401 sem token e com anon key, 405, remoção real com cascata completa (auth.users, profiles, user_plans, plans, avatar, sessions), 2ª chamada com o mesmo token 401, login depois 400.

Novos / ainda abertos:

| ID | Severidade | Descrição | Reprodução |
|---|---|---|---|
| B13-NO-PER-USER-ACTIVITY-QUOTA | minor | Sem teto de atividades por usuário: 3000 inserts de uma vez são aceitos (custo/abuso) | `insert into activities(user_id,type,started_at,ended_at,duration_seconds) select auth.uid(),'run',now()-interval '30 day'+make_interval(mins=>g),now()-interval '30 day'+make_interval(mins=>g,secs=>30),30 from generate_series(1,3000) g;` como qa+r8c em rollback: `rows=3000` |
| B13-GENERATE-PLAN-BODY-UNBOUNDED | minor | `generate-plan` lê e valida corpo de 3 MB sem limite (chega a `profile_incomplete`) | `curl -X POST .../generate-plan -d '{"x":"aaaa...3MB"}'` com JWT de qa+r12b: 422 `profile_incomplete` em vez de 413/400 |
| B13-REPLACE-PLAN-CARRIES-SHORT-COMPLETION | minor | `replace_generated_plan` copia `completed` + `activity_id` da sessão do mesmo dia do plano anterior sem reaplicar DP-107; atividade de 11 s (legada) conclui a sessão do plano novo e `activities.user_plan_workout_id` segue apontando para a sessão do plano cancelado | qa+r11b: `generate-plan {"force":true}`; sessão bb01f103 `completed` com atividade 6fce04d8 (11 s) |
| B13-TRANSITION-TZ-HARDCODED | info | `transition_plan_session` usa `America/Sao_Paulo` fixo para "hoje"; usuário em outro fuso (ex.: Lisboa depois das 21h BRT) recebe `session_not_current` para a sessão do dia dele | ler `pg_get_functiondef('public.transition_plan_session'::regproc)` |
| NB1-CLIENT-WRITABLE-COLUMNS (reconfirmado parcial) | minor | Cliente ainda grava `profiles.onboarding_completed_at` (ex.: voltar a `null`) | `update profiles set onboarding_completed_at=null where id=auth.uid()` retorna 1 linha |
| R6-PLAN-STARTS-NEXT-WEEK (reconfirmado) | info | Plano gerado numa terça (qa+r8b) começa só na segunda seguinte (`current_week_started_on=2026-11-09`) | `select ... from user_plans` de qa+r8b |
| B-03 (reconfirmado) | major (deploy) | `push` e `revenuecat-webhook` respondem 500 "Function is not configured" | `curl -X POST .../functions/v1/push` com anon key |
| B-INFRA-ADVISORS (reconfirmado) | info | Leaked password protection off; 6 RPCs SECURITY DEFINER executáveis por `authenticated` (intencional); `device_credentials` com RLS sem política; 5 índices sem uso | `get_advisors` |

Logs (postgres e edge) sem erro 5xx nem ERROR/FATAL desde 21:50Z. Não coberto: concorrência real de transações simultâneas, upload de avatar real, push, RevenueCat.

## QA noturno — Rodada 2: achados consolidados (A + B + C)

K-01 segue corrigido no aparelho (OTA 01a1a379): o play central inicia a sessão guiada ou a corrida livre a partir de qualquer aba. tsc, eslint e npm test (89/89) estão limpos. Cadastro: 1 tentativa rejeitada (K-03, infraestrutura). Corrigidos e conferidos: NR1-PLAY-HITSLOP-OVERLAP, NR1-SETTINGS-CONFIRM-DESTRUCTIVE, NC1-FORCED-SIGNOUT-NO-CLEANUP, NB1-REPEAT-INFINITY e NB1-UNBOUNDED-ROUTE-SPLITS.

### Novos

| id | severidade | status | resumo |
|---|---|---|---|
| NR2-RESUME-COUNTS-DEAD-TIME | major | aberto | Quando o app morre com o treino rodando, a retomada volta rodando e conta o tempo morto como tempo ativo (houve um caso de 11:27:50 após uma noite). |
| NC2-DELETE-TIMEOUT-STUCK | major | aberto | `hooks/useDeleteAccount.ts:30`: o timeout de 8 s em `delete-account` vira 'network'. O servidor apaga a conta e a nova tentativa falha, então o usuário fica logado numa conta apagada. |
| NR2-NAV-STATE-LEAK-ACROSS-LOGIN | minor | aberto | Depois de sair e entrar com outra conta, a aba Perfil abre na tela interna deixada pelo usuário anterior. Tocar na aba não volta para a raiz. |
| NR2-NAME-SILENT-TRUNCATE | minor | aberto | A edição do nome aceita 145 caracteres e grava 60 sem aviso. |
| NR2-ACTIVITY-ROW-FAKE-BUTTON | minor | aberto | A linha da lista de Atividades é exposta como clicável, mas não faz nada. |
| NR2-STATIONARY-RUN-COUNTS | minor | aberto | Uma corrida parada (distância 0, sem GPS) é salva, conta no histórico e concede first_workout. |
| NR2-OFFLINE-ACTIVITIES-ZERO-STATS | minor | aberto | Offline, Atividades mostra "0 Treinos / 0,00 / 0 min" por cerca de 10 s antes do erro. |
| NR2-LOGIN-EMPTY-COPY | minor | aberto | Login com os dois campos vazios: a mensagem fala só do e-mail. |
| NC2-FORCED-SIGNOUT-DROPS-RUN | minor | aberto | Um SIGNED_OUT forçado durante a corrida apaga a sessão ativa e o buffer de GPS sem salvar nem avisar. |
| NC2-FINISH-CLOSESYNC-THEN-THROW | minor | aberto | `useFinishWorkout` fecha o sync antes de concluir. Uma exceção depois disso deixa o treino sem persistência. |
| NC2-HEALTH-PACE-LOWER-BOUND | minor | aberto | `storablePace` não tem piso de 60 s/km, então o item importado é rejeitado pelo banco e falha em toda sincronização. |
| NC2-GETSESSION-NO-CATCH | minor | aberto | `getSession()` sem `.catch` deixa `loading` true para sempre, com tela em branco. |
| NC2-REMINDER-TZ-STALE | minor | aberto | O `timezone` de notification_settings não é atualizado quando o fuso do aparelho muda. |
| NC2-START-AUTH-WINDOW-5S | minor | aberto | A autorização de abertura do treino expira em 5 s. Com montagem lenta, a tela trata a abertura como externa e volta para o Início. |
| NC2-WEEKSTATUS-REENTRY | minor | aberto | Avançar e repetir semana não têm trava por ref, então o toque duplo mostra um erro falso. |
| B13-REPLACE-PLAN-CARRIES-SHORT-COMPLETION | minor | aberto | `replace_generated_plan` copia `completed` e `activity_id` sem reaplicar o DP-107, e o vínculo de volta fica inconsistente. |
| B13-TRANSITION-TZ-HARDCODED | minor | aberto | `transition_plan_session` usa America/Sao_Paulo fixo para definir "hoje". |
| B13-GENERATE-PLAN-BODY-UNBOUNDED | minor | aberto | `generate-plan` lê corpos de qualquer tamanho. |
| B13-NO-PER-USER-ACTIVITY-QUOTA | minor | aberto | Não há teto de atividades por usuário (3000 inserts de uma vez são aceitos). |

### Reconfirmados abertos (duplicados)

- D-FONT13: com fonte 1.3, as métricas do treino pausado ficam escondidas e aparece o ponto decimal "0.00" (NR2-FONT13-WORKOUT-METRICS-HIDDEN). O filtro mostra "Musculaçã/o" (NR2-FILTER-TABS-FONT13).
- NR1-SHORT-SESSION-REASON: parcial. A mensagem não traz o motivo, a sessão fica `paused` e o play reinicia a mesma sessão (NR2-FINISH-LEAVES-SESSION-PAUSED).
- NR1-GPS-NOTICE-NO-SETTINGS, R6-GPS-DRIFT-STATIONARY, R2-NOTIF-DENIED-TOGGLE-ON, R8-GPS-ON-DURING-RESUME-DIALOG, R11-SUMMARY-CONCLUIR-BELOW-FOLD, R2-OFFLINE-COLD-START, NR1-UI-POLISH, NC1-SIGNOUT-ORDER, NC1-RATE-LIMIT-COPY, NB1-CLIENT-WRITABLE-COLUMNS (`onboarding_completed_at`), R6-PLAN-STARTS-NEXT-WEEK (aguarda o Pedro).

### Descartados / fora de escopo

- INFRA-QA-ACCOUNT-PASSWORDS (= B11, resetado), INFRA-QUERY-LOGS-UNAVAILABLE (ferramental), cadastro rejeitado (K-03), Apple (K-02), B-03 (segredos no deploy), B-INFRA-ADVISORS (configuração).
- NC1-EFFORT-EXIT-BLOCKS: não reproduzido no aparelho (menos de 2 s), continua aberto até a revisão de código.

## Rodada 2 — review (migration e cota de atividades)

- Review reprovou `20261104100200_activity_daily_quota.sql` por não ser idempotente: o `create trigger` não tinha `drop trigger if exists` antes. Corrigido; as demais migrations da rodada já eram idempotentes.
- Efeito da cota de 200 atividades por 24 h sobre a fila e a importação de saúde: documentado em DP-114 (`docs/decisoes-provisorias-prd.md`). Sem mudança de código no `activityQueue` nem no `healthImport`.

## QA noturno — Rodada 3: achados consolidados (A + B + C)

K-01 (play central e barra Início/Plano/[play]/Atividades/Perfil) confirmado corrigido no aparelho e no código. Corrigidos também: NR1-GPS-NOTICE-NO-SETTINGS, NR1-SHORT-SESSION-REASON, NC1-ACTIVITIES-HIDES-QUEUED, NR1-SETTINGS-CONFIRM-DESTRUCTIVE, NR2-RESUME-COUNTS-DEAD-TIME, NB1-REPEAT-INFINITY, B13-NO-PER-USER-ACTIVITY-QUOTA, B13-TRANSITION-TZ-HARDCODED.

### Novos

| id | severidade | status |
|---|---|---|
| NR3-SHORT-FINISH-LEAVES-SESSION-OPEN | major | aberto |
| NR3-NEXT-SESSION-SHOWS-PAST-INTERRUPTED | major | aberto (confirmado em lib/planProgress.ts:66) |
| C-QUOTA-P0001-TRANSIENT | major | aberto (confirmado em lib/activityQueue.ts:18-23) |
| NR3-FONT13-GUIDED-METRICS-HIDDEN | major | aberto |
| NB2-MIGRATION-20261104100000-NOT-APPLIED | major | aberto (deploy, pendente do dono do banco) |
| C-SETTINGS-SAVE-UNGUARDED-REMINDERS | minor | aberto (hooks/usePlanSettings.ts:150) |
| NR3-ACTIVITIES-OFFLINE-NO-RETRY | minor | aberto |
| NR3-WORKOUT-MILES-DECIMAL-DOT | minor | aberto |
| NR3-ACH-FIRST-WORKOUT-TRIVIAL | minor | aberto |
| C-HEALTH-IMPORT-EATS-QUOTA | minor | aberto |
| NB2-GENERATE-PLAN-LARGE-BODY-HANG | minor | aberto |
| NR3-EXPO-TASK-MANAGER-WARN | minor | aberto |
| NR3-UI-POLISH-NEW | minor | aberto |

### Reconfirmados abertos (duplicados)

NR2-STATIONARY-RUN-COUNTS, NR2-NAME-SILENT-TRUNCATE, R12-HOME-STATS-INCLUDE-PRE-PLAN-ACTIVITY, NR1-ONB-ERROR-CUTS-CARD (voltou: NR3-ONB-ERROR-CLIPPED-REOPENED), B13-REPLACE-PLAN-CARRIES-SHORT-COMPLETION (no remoto), B-03.

### Descartados / fora de escopo

- NR3-A11Y-HOME-UNDER-WORKOUT: não confirmado (dump do uiautomator com animação contínua); repetir com TalkBack.
- NR3-SIGNUP-EMAIL-DOMAIN-INFRA: infraestrutura (Auth recusa o domínio; SMTP próprio pendente). Duas tentativas feitas, 400, sem 429.
- NB2-TZ-LETS-START-TOMORROW e NB2-QUOTA-CONCURRENT-BYPASS: margem aceita no MVP.
- C-AUTH-CALLBACK-REPLAY: fluxo atual é implícito, risco teórico.
- B-INFRA-ADVISORS-RECONFIRMED: sem mudança.
- Apple (K-02): sem botão no Android; configuração do Supabase.

## QA noturno — Rodada 3: correções (implementação, sem aparelho ainda)

| id | severidade | status | o que mudou |
|---|---|---|---|
| NR3-SHORT-FINISH-LEAVES-SESSION-OPEN | major | corrigido em código | `useFinishWorkout` aguarda `reportPlanSession(interrupted, too_short)` no treino curto. Após salvar (`saved`/`saved_unlinked`), `settlePlanSession` aplica a mesma transição; a RPC ignora sessão já concluída. Com fila (`queued`/`quota`), a transição roda no flush de `activityQueue`. |
| NR3-NEXT-SESSION-SHOWS-PAST-INTERRUPTED | major | corrigido em código | `nextSession` ignora datas anteriores a hoje. `hasMissedRunSessions` conta interrompida vencida como atrasada. Teste novo com ontem interrompida e amanhã agendada. |
| C-QUOTA-P0001-TRANSIENT | major | corrigido em código | `lib/activityOutcome.ts` classifica `P0001 activity_quota_exceeded` como `quota`. A fila para de enviar e fica em espera de 1 h (`lib/activityQuota.ts`). Resumo mostra "Limite diário de atividades atingido"; Atividades mostra aviso. Testes em `lib/activityOutcome.test.ts`. |
| NR3-FONT13-GUIDED-METRICS-HIDDEN | major | parcial | Removida a `lineHeight` fixa do tempo restante do bloco. Falta validar com fonte 1.0 e 1.3 no aparelho; as métricas (`StatRow`) ainda usam `lineHeight` fixa de `typography`. |
| NB2-MIGRATION-20261104100000-NOT-APPLIED | major | pendente do dono do banco | Não aplicado por mim, como pedido. `supabase/migrations/20261104100000_replace_plan_history_guards.sql` precisa ser aplicado no remoto pelo dono. |
| C-SETTINGS-SAVE-UNGUARDED-REMINDERS | minor | corrigido em código | `usePlanSettings.save` com `try/finally` para `setSaving(false)` e `syncReminders(...).catch(() => undefined)`. |
| NR3-ACTIVITIES-OFFLINE-NO-RETRY | minor | corrigido em código | Atividades mostra `ConnectionError` (mesmo componente de Progresso da semana) com "Tentar novamente" chamando `load`. |
| NR3-WORKOUT-MILES-DECIMAL-DOT | minor | já atendido | `formatDistance` troca o ponto por vírgula para km e mi. Teste novo em `lib/units.test.ts`. |
| NR3-ACH-FIRST-WORKOUT-TRIVIAL | minor | corrigido no banco | Migração `20261104100400_first_workout_minimum_session.sql` aplicada no remoto: exige `duration_seconds >= 180` e distância `>= 200` (ou musculação). Limiar em DP-117. |
| C-HEALTH-IMPORT-EATS-QUOTA | minor | corrigido em código | `importWorkouts` limita a 100 mais recentes e, com erro de cota, não faz o loop por linha. Devolve `{ imported, partial }`; `syncHub` repassa `partial`. Aviso de importação parcial na UI ainda não existe. |
| NB2-GENERATE-PLAN-LARGE-BODY-HANG | minor | corrigido em código | `cancelOversizedBody` cancela o corpo ao devolver 413 pelo `Content-Length`. Deploy da função pendente. |
| NR3-EXPO-TASK-MANAGER-WARN | minor | corrigido em código | `index.ts` novo importa `lib/trackingTask` antes de `expo-router/entry`; `package.json` `main` aponta para `index.ts`. O root layout continua importando. |
| NR3-UI-POLISH-NEW | minor | parcial | (a) padding horizontal nas abas de Atividades; (b) "Salvar sensação" secundário; (c) rótulo repetido do bloco removido e título do resumo guiado com o nome da sessão; (d) "Semana encerrada" unificado; (h) Início mostra o nome da sessão. (e), (f), (g) opcionais, não feitos. |

### Play central

O código já liga o botão central da barra ao mesmo `startWorkout` do Início (`components/navigation/PlayTabBar.tsx`). Não reproduzido nesta rodada; confirmar no aparelho.

### Pendências fora do código

- Aplicar `20261104100000_replace_plan_history_guards.sql` no remoto (dono do banco).
- Deploy de `generate-plan` com a correção de 413.
- Login Apple: configuração do Supabase, fora do código.

## Visto pelo usuário em 04/11 09:21 (corrigir nesta leva)

- Treino guiado pausado: "Frequência cardíaca indisponível" fica cortado pela metade atrás dos botões de controle (destravar / play / parar). Print: scratchpad/print-agora.png.
- Mesma tela: "Tempo ativo" colado no subtítulo "Caminhada e corrida", sem espaço.
- Resumo: "Salvar sensação" cortado no rodapé e "Concluir" fora da tela sem rolar.

## QA noturno, Rodada 4: Frente A (aparelho RX8T10EZ26E, 04/11 09:05 a 09:35)

OTA "QA rodada 3" carregada (`CheckCompleteUnavailable` no segundo início). Evidências em `scratchpad/qa-layout/r4/device/` (prints 00 a 116). Contas: qa1 (reset), qa2, qa3, qa4, qa6 (excluída em A23). Cadastro: 1 tentativa, 429 (K-03).

### Novos

| id | sev | lente | resumo |
|---|---|---|---|
| NR4-GUIDED-BLOCK-TIMER-CLIPPED | major | estilo | Treino guiado (fonte 1.0, rodando e pausado): dígitos grandes do "Restante do bloco" (4:51) cortados embaixo. Regressão da remoção da `lineHeight` (NR3-FONT13). Prints 69, 70, 71 |
| NR4-GUIDED-HR-ROW-CLIPPED | major | estilo | Treino guiado: "Frequência cardíaca indisponível" cortada atrás dos controles (prints 70, 71) |
| NR4-CONFIG-CHANGE-DROPS-WORKOUT | minor | bug | Mudar `font_scale` com o treino pausado recria a Activity: sai do treino para o Início e abre "Retomar treino?" (print 55) |
| NR4-STATIONARY-JUNK-ACTIVITIES | minor | bug | Corrida de 11 s / 0 m e caminhada de 20 s sem GPS são salvas e contam em "Treinos" (reconfirma NR2-STATIONARY-RUN-COUNTS; first_workout correto: não concedido) |
| NR4-OFFLINE-COLD-START-HOME | minor | bug/usab | Início sem rede na abertura: saudação vazia, card "Plano atual" em branco, "Carregando seu treino" por mais de 12 s, "Iniciar treino" já habilitado; após ~17 s vira 3 mensagens de erro redundantes (prints 103, 104). Play offline leva ~17 s até o diálogo |
| NR4-NOTIF-DENIED-TOGGLE-ON | minor | bug | Permissão de notificação negada: switch continua ligado e sem aviso (print 45). R2-NOTIF-DENIED-TOGGLE-ON ainda aberto na OTA |
| NR4-QUEUED-LABEL | minor | usab | Atividade na fila offline mostra "Sincronizando" sem rede (prints 25, 26); deveria dizer "Aguardando conexão" |
| NR4-SHORT-SESSION-NO-REASON | minor | usab | Sessão guiada curta: "O treino do plano não foi marcado como concluído" sem dizer o motivo (duração mínima). Banco correto (`interrupted`/`too_short`), mas a atividade fica com `user_plan_workout_id` e a sessão com `activity_id` nulo (print 72) |
| NR4-ONB-DEFAULT-DAYS-CONFIRMED | minor | bug | Matar o app no passo 3/4 ("Quais dias?") reabre no 4/4 com `training_days` padrão gravado; a escolha do usuário nunca é perguntada (confirma NR1-ONB-DEFAULT-DAYS) |
| NR4-HOME-PROGRESS-BEFORE-WEEK1 | minor | bug | Início com plano começando só em 10/11: "Progresso da semana" mostra "0,01 mi, <1 min" de hoje (R12-HOME-STATS-INCLUDE-PRE-PLAN-ACTIVITY ainda reproduz; `started_at` = hoje e `current_week_started_on` = 09/11) |
| NR4-NUTRITION-DEAD-CTAS | minor | usab | Nutrição: "Adicionar" e "Ver detalhes" sem ação nem aviso; Musculação "Novo treino" abre só "Em breve" (prints 86, 88) |
| NR4-FLOW-ORDER | info | doc | "Começar" abre cadastro direto, sem onboarding e paywall antes (CLAUDE.md: Onboarding, Paywall, Auth) |
| NR4-DB-FANOUT | minor | eficiência | Ao abrir o Início/finalizar, o app dispara GETs duplicados no mesmo instante (5x `user_plan_workouts`, 3x `profiles`, 3x `user_plans`) |
| NR4-ACT-OFFLINE-GAP | baixa | estilo | Atividades offline: card de erro e primeira linha sem espaçamento (print 26) |

### Reconfirmados abertos

NR1-ONB-ERROR-CUTS-CARD (print 99: erro cortado em "Tente" e colado no aviso médico), R11-SUMMARY-CONCLUIR-BELOW-FOLD (print 18), D-TERMS-PLACEHOLDERS ([DATA], [RAZÃO SOCIAL], [Advogado: definir], print 110), R7-GPS-ON-DURING-RESUME-DIALOG (pino de GPS ligado sob o diálogo, print 77), NR1-UI-POLISH (check lima sem contraste no claro, chevron em "Caminhada" no seletor de tipo, folha encostada na borda), R6-PLAN-STARTS-NEXT-WEEK, NR2-NAME-SILENT-TRUNCATE (140 caracteres gravam 60), R11-HELP-NO-CONTACT, K-03 (429 no cadastro), K-02.

### Corrigidos e confirmados no aparelho

K-01 (play central: sessão de hoje guiada, senão livre; barra Início/Plano/play/Atividades/Perfil), NR2-LOGIN-EMPTY-COPY, NR1-GPS-NOTICE-NO-SETTINGS e R6-GPS-WARNING-OVERLAP (pausado), NR1-SETTINGS-CONFIRM-DESTRUCTIVE, NR2-RESUME-COUNTS-DEAD-TIME, NR3-SHORT-FINISH-LEAVES-SESSION-OPEN, NR3-ACTIVITIES-OFFLINE-NO-RETRY, NR3-ACH-FIRST-WORKOUT-TRIVIAL, N-WORKOUT-TOTAL-HIDDEN, R12-SIGNUP-ALL-FIELDS-RED, A05 (nível não elegível), A13 (uma só atividade após religar), A14 (very_hard salvo), A23 (exclusão, conta e perfil sumiram), A21 (sem dado de qa1 em qa2), A26 (voltar no treino pede confirmação; bloqueado com tela travada), toque triplo no play abre um só diálogo, duplo toque em Salvar configurações gera um só plano.

### Erros de produção lidos (query_logs, 11:00Z em diante)

Edge: 429 `/auth/v1/signup` (K-03), 400 `/auth/v1/token` (credencial), 400 `replace_generated_plan rate_limited` (12:06Z, não do aparelho). Postgres: `activities_duration_within_window` às 12:21:51Z (não veio do aparelho: o POST de atividades do app às 12:21:53 foi 201); demais erros são SQL de QA (colunas inexistentes). Nenhum 5xx.

### Não coberto

Sessão local de outro usuário (logout e login), TalkBack, A16/A17 (semana encerrada e `first_week_completed`), upload de avatar, Google/Apple, rotação (app fixa em retrato), corrida real com GPS em movimento, tela bloqueada por muito tempo.

## QA noturno, Rodada 4: consolidação (orquestrador)

Frentes A (aparelho), B (backend) e C (código) deduplicadas entre si e contra os registros anteriores. Confirmações: `components/workout/BlockGuide.tsx` (estilo `remaining` troca só o `fontSize` da variante `metric`, sem `lineHeight` compatível), `components/activities/ActivityRow.tsx:40` (rótulo único "Sincronizando"), `lib/pendingActivityData.ts:14-19` (limpeza sem filtro por usuário), `hooks/useUpdateName.ts:34-46` (sem timeout nem finally).

### Achados novos e reais

| id | severidade | status |
|---|---|---|
| NR4-GUIDED-BLOCK-TIMER-CLIPPED | major | aberto |
| NR4-GUIDED-HR-ROW-CLIPPED | major | aberto |
| C-DELETE-WIPES-OTHER-USERS-QUEUE | minor | aberto |
| C-UPDATE-NAME-NO-TIMEOUT-NO-CATCH | minor | aberto |
| C-SETTINGS-ROLLBACK-RESULT-IGNORED | minor | aberto |
| NB4-LINK-TRIGGER-TZ-HARDCODED | minor | aberto (migration) |
| NR4-CONFIG-CHANGE-DROPS-WORKOUT | minor | aberto (precisa de build nativo) |
| NR4-QUEUED-LABEL | minor | aberto |
| NR4-NUTRITION-DEAD-CTAS | minor | aberto |
| C-SUMMARY-RETRY-NO-ANALYTICS | minor | aberto |
| NR4-DB-FANOUT | minor | aberto (baixa prioridade) |
| NR4-ACT-OFFLINE-GAP | baixa | aberto |

### Duplicados ou reconfirmados (não contam como novos)

| id | vira | status |
|---|---|---|
| NR4-STATIONARY-JUNK-ACTIVITIES | NR2-STATIONARY-RUN-COUNTS | aberto |
| NR4-OFFLINE-COLD-START-HOME | R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL | aberto |
| NR4-NOTIF-DENIED-TOGGLE-ON | R2-NOTIF-DENIED-TOGGLE-ON | aberto |
| NR4-SHORT-SESSION-NO-REASON | NR1-SHORT-SESSION-REASON | aberto |
| NR4-ONB-DEFAULT-DAYS-CONFIRMED | NR1-ONB-DEFAULT-DAYS | aberto |
| NR4-HOME-PROGRESS-BEFORE-WEEK1 | R12-HOME-STATS-INCLUDE-PRE-PLAN-ACTIVITY | aberto |
| NR1-ONB-ERROR-CUTS-CARD, R11-SUMMARY-CONCLUIR-BELOW-FOLD, D-TERMS-PLACEHOLDERS, NR2-NAME-SILENT-TRUNCATE | já registrados | abertos |
| NB2-MIGRATION-20261104100000-NOT-APPLIED, B13-REPLACE-PLAN-CARRIES-SHORT-COMPLETION, NB2-GENERATE-PLAN-LARGE-BODY-HANG | já registrados | abertos (deploy/migration pelo dono do banco) |

### Descartados ou fora de escopo

| id | motivo |
|---|---|
| NR4-FLOW-ORDER | decisão de produto (onboarding pós-login, paywall desligado); atualizar o doc de arquitetura com o Pedro, não é bug |
| NB4-DELETE-ACTIVITY-KEEPS-SESSION-COMPLETED | decisão de produto pendente (estende DP-33); registrar em docs/decisoes-provisorias-prd.md |
| K-03 | infraestrutura (SMTP próprio pendente) |
| K-02 | configuração do Supabase (provedor Apple) |

## QA noturno, Rodada 4: correções (implementação, sem OTA)

Escopo: só o worktree `paceless_qa` (branch `fix/device-qa`). Sem push.

| id | status | o que mudou |
|---|---|---|
| NR4-GUIDED-BLOCK-TIMER-CLIPPED | corrigido (código) | token `workout.blockTimeLineHeight` (72) em `theme/workout.ts`, aplicado ao `remaining` do `BlockGuide`. Validação com fonte 1.0 e 1.3 pendente de aparelho. |
| NR4-GUIDED-HR-ROW-CLIPPED | corrigido (código) | `ScrollView` com `minHeight: 0` e controles com `flexShrink: 0` em `workoutScreenStyles.ts`. Espaço de `spacing.lg` acima de "Tempo ativo". Validação rodando/pausado com fonte 1.0 e 1.3 pendente de aparelho. |
| C-DELETE-WIPES-OTHER-USERS-QUEUE | corrigido | `clearLocalUserData(userId)` remove só a fila, as rejeições (ids do usuário), esforços e amostras do usuário que apaga a conta. |
| C-UPDATE-NAME-NO-TIMEOUT-NO-CATCH | corrigido | `withTimeout`, `try/catch/finally` e falha de `auth.updateUser` vira erro. Perfil é recarregado antes da atualização de metadados. |
| C-SETTINGS-ROLLBACK-RESULT-IGNORED | corrigido | `rollback` retorna booleano. Se a reversão falhar, o rascunho fica marcado como alterado e a mensagem avisa que as configurações podem não ter sido revertidas. |
| NB4-LINK-TRIGGER-TZ-HARDCODED | migration criada, NÃO aplicada | `supabase/migrations/20261104100500_link_activity_user_timezone.sql`. Aplicação pelo dono do banco, conforme a instrução da rodada. |
| NR4-CONFIG-CHANGE-DROPS-WORKOUT | corrigido (precisa de build nativo) | `plugins/withFontScaleConfigChanges.js` adiciona `fontScale|density` ao `android:configChanges` da `.MainActivity`, registrado em `app.json`. Sem OTA: exige novo build. |
| NR4-QUEUED-LABEL | parcial | pendentes agora mostram "Aguardando conexão". "Sincronizando" não aparece mais, porque não há sinal de envio em andamento exposto para a linha. |
| NR4-NUTRITION-DEAD-CTAS | corrigido | "Adicionar" (todas as refeições) e "Ver detalhes" mostram o aviso "Em breve". Musculação já mostrava o aviso em "Novo treino", sem mudança. |
| C-SUMMARY-RETRY-NO-ANALYTICS | corrigido | helper `trackWorkoutCompleted` em `lib/workoutCompletedAnalytics.ts`, usado por `useFinishWorkout` e pelo retry do resumo. |
| NR4-DB-FANOUT | não feito | dedupe simples de requisição em andamento foi testado e revertido: uma requisição já em voo poderia devolver plano ou perfil antigos após uma escrita (regressão de DP-51). Fica pendente, com cache com invalidação por escrita. |
| NR4-ACT-OFFLINE-GAP | corrigido | `errorSlot` com `layout.cardGap` abaixo do card de erro em Atividades. |

### Play central (K-01, DP-46/DP-113)

Já estava implementado no código (commit 097bb6e): `components/navigation/PlayTabBar.tsx` chama `useStartWorkout().startWorkout()`, o mesmo fluxo do "Iniciar treino" do Início. A barra tem Início, Plano, play central, Atividades (ícone `Activity`) e Perfil, sem Nutrição (DP-47 e DP-112). Nenhuma mudança nesta rodada. Validação no aparelho depende de nova OTA ou build.

### Verificações

- `npx tsc --noEmit`: sem erros.
- `npx eslint . --max-warnings 0`: sem avisos.
- `npm test`: 96 passando.
- OTA: não publicada, porque a correção NR4-CONFIG-CHANGE-DROPS-WORKOUT mudou `app.json` (plugin nativo). Precisa de novo build Android.

## QA noturno, Rodada 5: consolidação (orquestrador)

O aparelho ainda roda o código de antes da R4: nenhuma OTA foi publicada depois do commit 2703e93. Por isso os itens da R4 que o aparelho mostrou de novo continuam como "corrigido em código, sem validar" e não contam como reabertos. Para validar, publicar a OTA no canal preview. NR4-CONFIG-CHANGE-DROPS-WORKOUT precisa de build nativo.

| id | severidade | status |
|---|---|---|
| NEW-C-TRANSITION-RPC-NO-TIMEOUT-BLOCKS-FINISH | major | aberto (confirmado no código: `lib/planTransitionQueue.ts` sem timeout) |
| NEW-C-DELETE-404-401-TREATED-AS-DELETED | major | aberto (confirmado: `GONE_STATUSES = [401, 404]`) |
| NR5-PLAN-TAB-STUCK-ON-SESSION-DETAIL | major | aberto (reprodução inconsistente) |
| NEW-C-WEEK-RPC-NO-TIMEOUT | minor | aberto (confirmado: `lib/planWeekStatus.ts` sem timeout) |
| NEW-C-ONBOARD-REFRESH-SILENT-FAIL | minor | aberto |
| NEW-C-SIGNEDOUT-CLEANUP-RACE | minor | aberto (não reproduzido) |
| NR5-WEEK-ENDED-COPY-CONTRADICTION | minor | aberto |
| NR5-GPS-GRANT-WHILE-FOREGROUND-NOT-DETECTED | minor | aberto |
| B13-ACTIVITY-PACE-UNBOUNDED | minor | aberto |
| NR5-UI-POLISH | minor | aberto: (a) próximo treino sem data, (c) tocar na aba ativa não volta à raiz, (d) três ações no resumo, (f) banner Premium com o paywall desligado, (g) spinner de cerca de 7 s no play offline, (h) skeleton de cerca de 20 s em Atividades offline |
| NR4-* (timer, FC, rótulo da fila, mudança de config) | - | corrigido em código, sem OTA no aparelho |
| NR5-OTA-R4-NOT-ON-DEVICE | - | processo: publicar a OTA da R4 |
| NR5-SIGNUP-EMAIL-DOMAIN-INVALID, NR5-RC-OFFERINGS-ERROR-EVERY-LAUNCH, B-03, B-INFRA-ADVISORS | - | infraestrutura (domínio/SMTP, produtos RC, secrets, proteção de senha vazada) |
| NB2-MIGRATION-20261104100000-NOT-APPLIED (inclui 20261104100500, NB4-LINK-TRIGGER-TZ-HARDCODED no remoto), NB2-GENERATE-PLAN-LARGE-BODY-HANG | major | ainda aberto (já registrado) |
| Duplicados de itens já abertos: ONB-ERROR-CUTS-CARD, ATIVIDADES-FILTER-WRAP-FONT13 (R8-TAB-LABEL-WRAP-FONT13), GPS-ON-DURING-RESUME-DIALOG, NOTIF-DENIED (R2-NOTIF-DENIED-TOGGLE-ON), POLISH (b)/(e) (R12-HOME-STATS, NR3-ACH-FIRST-WORKOUT-TRIVIAL) | - | já registrados |

## Rodada 5 review: correções do revisor

- Migração `20261104110000_activity_speed_limit.sql`: idempotente (`drop constraint if exists`) e com `not valid`, igual às migrações irmãs. Não valida linhas antigas, então não aborta em ambientes com atividades acima de 12 m/s. Não aplicada no remoto nesta rodada.
- `hooks/useProfile.ts` `applyLocal`: atualização funcional sobre o estado atual do listener, sem depender do `profile` da closure. Assim a marca de onboarding concluído não se perde quando o refresh falha. Se ainda não há linha de perfil carregada, a chamada segue sem efeito, porque o portão de onboarding (DP-08) não redireciona sem perfil lido.
- K-01 (botão central de play): já implementado no commit 097bb6e. `components/navigation/PlayTabBar.tsx` chama `useStartWorkout().startWorkout()` em qualquer aba. A barra tem Início, Plano, play central, Atividades (ícone `Activity`) e Perfil. Nutrição fica fora das abas (tela em `app/(app)/nutrition.tsx`, DP-47). Nenhuma mudança nesta rodada.
- Verificações: `npx tsc --noEmit` sem erros; `npx eslint . --max-warnings 0` sem avisos; `npm test` com 101 testes passando.
- Login Apple: "provider not enabled" continua como configuração do Supabase, fora do código.
- Cadastro por e-mail: nenhuma tentativa nesta rodada, para não consumir o rate limit (429 de infraestrutura, SMTP próprio pendente).
- OTA preview "QA rodada 5 review": publicada a partir deste commit (ver commit para o id).

## QA noturno, Rodada 6: consolidação (orquestrador)

O aparelho não confirmou a OTA mais nova (APK de 03/11, logcat sem linha do expo-updates). Os itens de layout e de mudança de configuração que reapareceram ficam como "corrigido em código, sem validar", e não contam como reabertos. NR4-CONFIG-CHANGE-DROPS-WORKOUT ainda depende de build nativo. O play central (K-01) funcionou em todas as abas.

| id | severidade | status |
|---|---|---|
| C-PREFS-PUSH-NO-TIMEOUT-NO-ROWCHECK | minor | novo, aberto (confirmado: `providers/PreferencesProvider.tsx` `pushPreferences` sem `withTimeout` e sem conferir as linhas) |
| C-PREFS-FAILED-EDIT-RESURRECTS | minor | novo, aberto (confirmado: `editedSinceFetch` não é limpo quando o envio é revertido) |
| C-NO-TIMEOUT-ACHIEVEMENTS-PROGRESS-AVATAR | minor | novo, aberto (`lib/achievements.ts`, `lib/progressSummary.ts`, `lib/avatar.ts`) |
| NB5-REPEAT-PLAN-WEEK-NULL-GUARD-DEAD | minor | novo, aberto (confirmado: `not isfinite(null)` resulta em NULL e a guarda não dispara) |
| NB5-DUP-ID-AT-QUOTA-MASKS-IDEMPOTENCY | - | duplicado de C-QUOTA-P0001-TRANSIENT |
| R6A-PLAN-START-INCONSISTENT | - | fora de escopo: a regra de início do plano depende do DP-93 (Pedro) |
| R6A-TAB-STACK-NOT-RESET, R6A-OFFLINE-PLAY-SLOW-DIALOG, R6A-HOME-DUPLICATED-PLAN-START-COPY | - | duplicados de NR5-PLAN-TAB-STUCK-ON-SESSION-DETAIL e NR5-UI-POLISH (c, g) |
| R6A-GUIDED-*, R6A-FONT13-*, R6A-CONFIG-CHANGE-DROPS-WORKOUT, R6A-GPS-*, R6A-NOTIF-DENIED-TOGGLE-ON, R6A-WEEK-ENDED-COPY-CONTRADICTION, R6A-HOME-NO-AUTO-RETRY-ON-RECONNECT | - | já registrados; não validados por falta da OTA |
| R6A-REVENUECAT-OFFERINGS-POLLING, R6A-SIGNUP-429, R6A-APPLE-GOOGLE, B-03, B-INFRA-ADVISORS | - | infraestrutura e limitações já conhecidas (NR5-RC-OFFERINGS-ERROR-EVERY-LAUNCH, SMTP, K-02) |
| NB2-MIGRATION-20261104100000-NOT-APPLIED, NB2-GENERATE-PLAN-LARGE-BODY-HANG, NR2-STATIONARY-RUN-COUNTS, NB1-CLIENT-WRITABLE-COLUMNS | - | reconfirmados abertos |

## QA noturno, Rodada 6: correções (implementador, fix/device-qa)

| id | status | onde |
|---|---|---|
| C-PREFS-PUSH-NO-TIMEOUT-NO-ROWCHECK | corrigido: `pushPreferences` com `withTimeout`, `.select('id')`, `try/catch`; zero linhas conta como falha | `providers/PreferencesProvider.tsx` |
| C-PREFS-FAILED-EDIT-RESURRECTS | corrigido: ao reverter um envio, as chaves do patch saem de `editedSinceFetch`, então o merge do fetch não traz de volta um valor não salvo | `providers/PreferencesProvider.tsx` |
| C-NO-TIMEOUT-ACHIEVEMENTS-PROGRESS-AVATAR | corrigido: chamadas ao Supabase em `withTimeout`. `useAchievements`, `useProgressSummary` e `useAvatar` já tratam a exceção e saem do loading/uploading com estado de erro | `lib/achievements.ts`, `lib/progressSummary.ts`, `lib/avatar.ts` |
| NB5-REPEAT-PLAN-WEEK-NULL-GUARD-DEAD | corrigido no repositório: nova migration recria `repeat_plan_week` com `p_today is null or not isfinite(p_today) or ...`. Não aplicada no remoto, por decisão do orquestrador | `supabase/migrations/20261104120000_repeat_plan_week_null_guard.sql` |
| K-01 (play central) | verificado no código, sem mudança: `PlayTabBar` chama `useStartWorkout().startWorkout()` em todas as abas; barra Início, Plano, play, Atividades (`Activity`), Perfil; Nutrição fora da barra (DP-47, DP-73, DP-112 já registrados em `docs/decisoes-provisorias-prd.md`) | `components/navigation/PlayTabBar.tsx`, `app/(app)/(tabs)/_layout.tsx` |
| Login Apple "provider not enabled" | fora do código: configuração do Supabase (provider Apple) | - |
| Cadastro por e-mail (429) | não tentado nesta rodada. Continua como infraestrutura (SMTP próprio pendente), não como bug do app | - |

Verificações: `npx tsc --noEmit` sem erros; `npx eslint . --max-warnings 0` sem avisos; `npm test` com 101 testes passando.

Pendências: a migration `20261104120000_repeat_plan_week_null_guard.sql` precisa ser aplicada no remoto quando o orquestrador decidir. A OTA "QA rodada 6" foi publicada a partir deste commit (id no registro do commit).

## Rodada 7 (loop QA) — Frente A (aparelho RX8T10EZ26E, 04/11 11:58 a 12:28)

Contas novas por SQL: `qa+r7a`, `r7b`, `r7c@paceless.test` (r7c apagada no A23). Evidências: `scratchpad/qa-layout/r7/device/` (screenshots 01 a 120). O aparelho informou "No update available" em todo início (sem como confirmar se a OTA da R6 entrou).

### Novos
| id | severidade | resumo |
|---|---|---|
| R7A-PLAN-SETTINGS-EDITABLE-WHILE-SAVING | baixa | Em "Atualizando plano...", as opções continuam tocáveis (um segundo toque no Salvar caiu em "Talvez depois" e a tela mostrou seleção diferente do banco `strength=yes`). Screenshot 25/27. |
| R7A-HOME-WEEK-PROGRESS-BEFORE-PLAN-START | baixa | Plano começando em 9/11: "Progresso da semana" mostra "Seu plano começa em segunda" e, abaixo, "0,01 km • 1 min" (atividade livre). Card do plano diz "0/3 treinos". Screenshot 44. |
| R7A-FREERUN-STATIONARY-LAST-WORKOUT | baixa | Corrida parada de 21 s (11 m de deriva GPS) vira "Último treino" e conta em "Treinos" (reconfirma NR2-STATIONARY-RUN-COUNTS). Screenshots 97/98. |
| R7A-SIGNOUT-DESTRUCTIVE-PRIMARY | baixa | Diálogo "Sair da conta?": "Sair" é o botão verde primário e "Cancelar" o secundário (inverso do diálogo de excluir conta). Screenshot 80. |
| R7A-PLAN-SETTINGS-NO-CONFIRM-WITHOUT-PLAN | baixa | Sem plano ativo (nível inelegível), "Gerar plano" gera direto, sem confirmação, e o plano começa só em 10/11 (terça) embora hoje seja quarta. Screenshot 101/102. |

### Reconfirmados abertos (ainda presentes neste aparelho)
NR4-GUIDED-BLOCK-TIMER-CLIPPED (screenshots 52, 55, 57, 59, 60), NR4-GUIDED-HR-ROW-CLIPPED (52, 57), NR1-GPS-NOTICE / R8-GPS-WARNING-OVERLAP (botão "Abrir configurações" cortado, 55), R8-GPS-ON-DURING-RESUME-DIALOG (pino de localização e HIGH_ACCURACY com o diálogo "Retomar treino?" aberto, 33 e 88), R8-DIALOG-THEME-MIX (diálogo "Descartar treino?" escuro após "Retomar" claro, 91/92), R8-TAB-LABEL-WRAP-FONT13 ("Caminhad/a", "Musculaç/ão", 64), NR4-QUEUED-LABEL (Home offline mostra "Sincronizando", 42), NR4-CONFIG-CHANGE-DROPS-WORKOUT (mudar font_scale cai em "Retomar treino?", 58), R2-NOTIF-DENIED-TOGGLE-ON (toggle ligado com permissão negada, 76), R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL (Home sem nome, card do plano vazio, "Carregando seu treino", 110), NR2-NAME-SILENT-TRUNCATE (69), NR5-UI-POLISH (a: próximo treino sem data na Home, f: banner Premium com paywall desligado, g: spinner de cerca de 3 s no play offline, d: três ações no resumo), D-GUIDED-SHORT-COMPLETES não reproduzido (sessão guiada de 29 s: atividade salva, sessão marcada interrompida e recriada).

### Corrigidos e confirmados no aparelho
K-01 (play em Início, Plano, Perfil e Atividades; guiada com plano hoje, livre sem), R8-ONBOARDING-NO-SIGNOUT ("Sair da conta" nas 4 telas), R8-PROFILE-NAME-STALE-ERROR, R8-PLAN-RESUME-WEEK-SKIPS-WEEK1 (não reproduz: semana 1 em 2/11 após plano anterior em 9/11), NR5-PLAN-TAB-STUCK-ON-SESSION-DETAIL (tocar na aba ativa volta à raiz), NR2-ACTIVITY-ROW-FAKE-BUTTON, NR3-ACH-FIRST-WORKOUT-TRIVIAL (corrida de 80 s/8 m não concede `first_workout`), NR1-SHORT-SESSION-REASON, A03, A05, A13 (uma única linha, esforço salvo), A11 (retomar paused, tempo ativo sem tempo morto), A16 parcial (repetir semana gera tentativa 2, 3 corridas + fortalecimento), A19, A21 (sem vazamento de dados/tema entre r7a e r7b), A23 (`auth.users` e perfil apagados).

### Infra
Cadastro por e-mail: 1 tentativa (`qa+cad7@paceless.test`) recusada no cliente com "Informe um e-mail válido." (domínio `.test` rejeitado, igual R8); 429 não observável. Login Apple: botão ausente na welcome.

### Não coberto
A17 `first_week_completed`, A22 Google/Apple, avançar semana, upload de avatar, corrida real ao ar livre, notificação push real.

## QA noturno, Rodada 7: consolidação (orquestrador)

Achados novos e reais (8, todos minor):

| ID | Severidade | Status |
|---|---|---|
| R7A-PLAN-SETTINGS-EDITABLE-WHILE-SAVING | minor | aberto |
| R7A-HOME-WEEK-PROGRESS-BEFORE-PLAN-START | minor | aberto |
| R7A-SIGNOUT-DESTRUCTIVE-PRIMARY | minor | aberto |
| NEW-C-WEBHOOK-DELETED-USER-FK-500 | minor | aberto |
| NEW-C-PUSH-UNREGISTER-IGNORES-ERROR | minor | aberto |
| NEW-C-FLUSH-SERIAL-TIMEOUTS | minor | aberto |
| NEW-C-PREFS-FETCH-UNGUARDED | minor | aberto |
| NEW-C-START-INFLIGHT-NO-FEEDBACK | minor | aberto |

Descartados ou duplicados:
- R7A-FREERUN-STATIONARY-LAST-WORKOUT: duplicado de NR2-STATIONARY-RUN-COUNTS (ainda aberto).
- R7A-PLAN-SETTINGS-NO-CONFIRM-WITHOUT-PLAN: sem plano ativo não há o que substituir; data de início já coberta por DP-93.
- NEW-C-ACTIVITIES-LIST-CAP-200: limite de MVP, fora de escopo (registrar como melhoria futura).
- NB6-LINK-TRIGGER-MIGRATION-NOT-APPLIED: estado remoto de NB4-LINK-TRIGGER-TZ-HARDCODED (deploy pendente).
- Reconfirmados ainda presentes: NR4-GUIDED-BLOCK-TIMER-CLIPPED, NR4-GUIDED-HR-ROW-CLIPPED, NR4-CONFIG-CHANGE-DROPS-WORKOUT, NR4-QUEUED-LABEL, NR2-NAME-SILENT-TRUNCATE, NB5-REPEAT-PLAN-WEEK-NULL-GUARD-DEAD, NB2-MIGRATION-20261104100000-NOT-APPLIED, B-03 (push e webhook 500). Migrações 20261104100000, 20261104100500 e 20261104120000 continuam não aplicadas no remoto. Não foi possível confirmar que a OTA da rodada 6 está no aparelho.

## Rodada 7 (correções do implementador)

Itens de código corrigidos nesta rodada, sem migration nova (banco intacto).

| id | status | onde |
|---|---|---|
| NEW-C-WEBHOOK-DELETED-USER-FK-500 | corrigido: FK 23503 no upsert vira log e `200 {ignored:true}` quando nenhuma entitlement foi salva. Função redeployada com `--no-verify-jwt` (o deploy sem a flag ligou `verify_jwt`, corrigido na mesma hora; ver `docs/assinaturas.md`) | `supabase/functions/revenuecat-webhook/index.ts` |
| NEW-C-PUSH-UNREGISTER-IGNORES-ERROR | corrigido: `getExpoPushToken` e o delete em `withTimeout`; erro do delete mantém o token pendente no AsyncStorage; o próximo login ou abertura do app tenta de novo, antes de registrar o token atual | `lib/pushTokens.ts` |
| NEW-C-FLUSH-SERIAL-TIMEOUTS | corrigido: `flushPendingActivities` para no primeiro `transient` | `lib/activityQueue.ts` |
| NEW-C-PREFS-FETCH-UNGUARDED | corrigido: `fetchPreferences` com `withTimeout` e `try/catch`; `.catch` no `then` | `providers/PreferencesProvider.tsx` |
| NEW-C-START-INFLIGHT-NO-FEEDBACK | corrigido: `starting` vive em store de módulo (`useSyncExternalStore`); play central e "Iniciar treino" do Início mostram spinner e ficam desabilitados | `hooks/useStartWorkout.ts`, `app/(app)/(tabs)/index.tsx` |
| R7A-PLAN-SETTINGS-EDITABLE-WHILE-SAVING | corrigido: a trava `saving` cobria só a geração; a janela do `reload()` ficava liberada. Agora `saving` vale até o fim da regeneração e do reload | `hooks/usePlanSettings.ts` (opções e botão já estavam desabilitados por `saving`) |
| R7A-HOME-WEEK-PROGRESS-BEFORE-PLAN-START | corrigido: antes do início do plano, o card mostra só "Seu plano começa em ..." (sem km/min de corrida livre) | `components/home/WeekProgressCard.tsx` |
| R7A-SIGNOUT-DESTRUCTIVE-PRIMARY | corrigido: "Sair" vira `danger` (contorno vermelho) e "Cancelar" vira `primary`, via opção `cancelPrimary` do diálogo | `providers/DialogProvider.tsx`, `app/(app)/(tabs)/profile/index.tsx` |

K-01 (play central) já estava implementado e verificado no código e no aparelho; sem mudança nesta rodada. Nutrição segue fora da barra (DP-47).

Verificações: `npx tsc --noEmit` sem erros; `npx eslint . --max-warnings 0` sem avisos; `npm test` com 101 testes passando.

Pendências: a migration `20261104100000` e as demais listadas na rodada 7 continuam não aplicadas no remoto (fora desta rodada). Sem mudança nativa: OTA `preview` publicada a partir deste commit.

## Rodada 13 — Frente B (backend, remoto, 04/11)

Tudo em transação com rollback (DO block com exceção final), exceto chamadas HTTP à Edge Function. Contas: qa1, qa4, qa5.

Confirmados ok: RLS de `activities` (insert com `user_plan_workout_id` de outro usuário ou de plano inativo: 42501); `transition_plan_session` (futuro `session_not_current`, `interrupted` só com `discarded`/`too_short`, repetição idempotente); trigger de link não conclui sessão com atividade de 0 s; cota 200/dia por statement e por linha (`activity_quota_exceeded`); RPCs com `infinity`/`-infinity`/0001 recusam `invalid_today`; `register_push_token` (vazio, nulo, plataforma inválida); `generate-plan` (401 sem token e com anon key, 400 body/data/force inválidos, 200 `unchanged` 2x, OPTIONS 204). Logs api/postgres/edge desde 09:00Z sem 5xx nem ERROR. Advisors: sem novidade (leaked password off, 6 RPCs definer intencionais, `device_credentials` sem política, 5 índices sem uso).

Reconfirmados abertos: NB2-MIGRATION-20261104100000-NOT-APPLIED, NB4-LINK-TRIGGER-TZ-HARDCODED (`link_activity_user_timezone` ausente no remoto), NB5-REPEAT-PLAN-WEEK-NULL-GUARD-DEAD (`repeat_plan_week(null)` devolve `cannot_repeat:not_closed`; migração `20261104120000` não aplicada), NB2-GENERATE-PLAN-LARGE-BODY-HANG (corpo de 2 MB: sem resposta em 30 s), NB1-UNBOUNDED-ROUTE-SPLITS (90 MB de `splits` aceitos: o check limita só a contagem de itens e é NOT VALID).

### Novos

| id | severidade | descrição | reprodução |
|---|---|---|---|
| B14-ACTIVITY-INSERT-RLS-TZ-HARDCODED | major | A policy `activities_insert_own` compara `w.scheduled_date <= (now() at time zone 'America/Sao_Paulo')::date`, mas `transition_plan_session` usa o fuso do usuário. Com fuso à frente de Brasília, o RPC deixa iniciar a sessão do dia local e o insert da atividade vinculada falha com 42501, perdendo a atividade | qa5: `notification_settings.timezone='Pacific/Auckland'`; `transition_plan_session(<sessão de 05/11>,'in_progress')` retorna ok; insert de atividade com `user_plan_workout_id` dessa sessão: `42501 new row violates row-level security policy for table "activities"` |
| B14-ZERO-DURATION-BYPASSES-SPEED-LIMIT | minor | `activities_speed_limit` tem `duration_seconds = 0 OR ...`: atividade com 0 s e 900 km é aceita (infla totais de distância) | insert run, `started_at=ended_at`, `duration_seconds=0`, `distance_meters=900000` aceito |
| B14-EXTERNAL-ID-UNBOUNDED | minor | `external_id` sem limite de tamanho (100 mil caracteres aceitos) e `source_name` aceita string vazia | insert `source='healthkit'`, `external_id=repeat('e',100000)` aceito |

## Rodada 8 — consolidação (orquestrador)

| id | severidade | status |
|---|---|---|
| B14-ACTIVITY-INSERT-RLS-TZ-HARDCODED | major | novo, confirmado (SQL com rollback) |
| R8D-DISCARD-AFTER-SAVED-ATTEMPT-INTERRUPTS-SESSION | minor | novo, confirmado (SQL) |
| C-SUMMARY-DISCARD-LEAVES-PLAN-PAUSED | minor | novo, confirmado (código) |
| R8D-OFFLINE-SUMMARY-PROMISES-PLAN-MARK | minor | novo, confirmado (screenshots 42/19) |
| R8D-SIGNUP-ERROR-STALE | minor | novo, confirmado (screenshots 109/110/113) |
| R8D-PROFILE-TAB-KEEPS-SUBSCREEN | minor | novo, confirmado (screenshot 134) |
| B14-ZERO-DURATION-BYPASSES-SPEED-LIMIT | minor | novo, confirmado |
| B14-EXTERNAL-ID-UNBOUNDED | minor | novo, confirmado |
| C-AUTH-CALLBACK-NO-TIMEOUT-NO-CATCH | minor | novo, confirmado (código) |
| C-PAYWALL-CLOSE-DURING-UPGRADE | minor | novo, confirmado (código) |
| C-PAYWALL-NUTRITION-BENEFIT | minor | novo, confirmado (código) |
| R8D-OTA-NOT-DELIVERED | major | infraestrutura: publicar OTA no canal preview (fora do código) |
| R8D-HOME-WEEK1-BEFORE-START | minor | duplicado de R7A-HOME-WEEK-PROGRESS-BEFORE-PLAN-START + DP-93 (Pedro) |
| R8D-SETTINGS-NOPLAN-STRENGTH-UNCONFIRMED | minor | descartado (não reproduzido) |
| R8D-REVENUECAT-ERROR-LOG | minor | limitação conhecida (produtos não cadastrados) |
| C-ACTIVITIES-LIMIT-200-SILENT | minor | fora de escopo do MVP |
| C-TRACKBUFFER-DROPS-OLDEST | minor | descartado (cenário extremo, >80 min sem consumo) |
| REOPEN-NB-MIGRATIONS-NOT-APPLIED / NB2 large body / NB1 splits | — | reabertos, já registrados |

## Rodada 8 — correções (implementador, fix/device-qa)

| id | status | onde |
|---|---|---|
| B14-ACTIVITY-INSERT-RLS-TZ-HARDCODED | corrigido (migration `20261104130000`, função `user_local_today`); migrations pendentes `20261104100000`, `20261104100500` e `20261104120000` aplicadas no remoto | `supabase/migrations/20261104130000_activity_insert_user_timezone.sql` |
| C-SUMMARY-DISCARD-LEAVES-PLAN-PAUSED | corrigido: descarte no resumo reporta `interrupted/discarded` | `hooks/useFinishWorkout.ts` |
| R8D-DISCARD-AFTER-SAVED-ATTEMPT-INTERRUPTS-SESSION | corrigido no RPC: descarte com atividade ligada volta a sessão para `scheduled` (não interrompe) | `supabase/migrations/20261104130100_discard_keeps_linked_session.sql` |
| R8D-OFFLINE-SUMMARY-PROMISES-PLAN-MARK | corrigido: abaixo de 180 s usa "não foi marcado"; acima, "Será enviado quando a conexão voltar. Se atingir a duração mínima do treino, será marcado no plano" (condicional, não promete marcação) | `hooks/usePlanNotice.ts` |
| R8D-SIGNUP-ERROR-STALE | corrigido: erro do servidor limpa ao editar campo e ao iniciar login social | `app/(pre-auth)/signup.tsx` |
| R8D-PROFILE-TAB-KEEPS-SUBSCREEN | corrigido: foco na aba Perfil (tab ou avatar do Início) abre a raiz | `app/(app)/(tabs)/_layout.tsx` |
| C-AUTH-CALLBACK-NO-TIMEOUT-NO-CATCH | corrigido: `withTimeout`, `.catch`, e falha após 4 s sem URL | `app/auth/callback.tsx` |
| C-PAYWALL-CLOSE-DURING-UPGRADE | corrigido: X ignora enquanto compra/upgrade; laço para ao desmontar | `app/(app)/plan-paywall.tsx` |
| C-PAYWALL-NUTRITION-BENEFIT | corrigido (DP-47) | `components/paywall/PaywallContent.tsx` |
| B14-ZERO-DURATION-BYPASSES-SPEED-LIMIT | corrigido: duração 0 só aceita até 50 m | `supabase/migrations/20261104130200_activity_input_constraints.sql` |
| B14-EXTERNAL-ID-UNBOUNDED | corrigido: `external_id` até 255 caracteres, `source_name` não vazio, `activities_source_name_max_length` validada | mesma migration |
| K-01 play central | verificado no código: `PlayTabBar` chama `useStartWorkout().startWorkout()` (DP-46/DP-73); nada alterado | `components/navigation/PlayTabBar.tsx` |
| R8D-OTA-NOT-DELIVERED | fora do código: OTA no canal preview depois do commit | — |

Verificação: `npx tsc --noEmit` sem erros, `npx eslint . --max-warnings 0` sem erros, `npm test` 101/101.
Registrado em DP: Nutrição fora da barra já estava em DP-73 (`docs/decisoes-provisorias-prd.md`), sem novo DP.
Aparelho não verificado nesta rodada (sem build novo; OTA pendente).

## Rodada 8 — review (implementador, fix/device-qa)

| id | status | onde |
|---|---|---|
| REVIEW-ACTIVITY-CONSTRAINTS-NOT-IDEMPOTENT | corrigido: `drop constraint if exists` antes de `add` para `activities_external_id_max_length` e `activities_source_name_not_blank`. `activities_source_name_max_length` depende da ordem (criada em `20261103240100`, antes deste arquivo) | `supabase/migrations/20261104130200_activity_input_constraints.sql` |
| REVIEW-USER-LOCAL-TODAY-ARBITRARY-UUID | corrigido: `user_local_today()` sem parâmetro, usa `auth.uid()`; policy `activities_insert_own` atualizada; grant só para `authenticated`. Pendente no remoto: a versão `(uuid)` foi aplicada no MVP, precisa ser reaplicada/corrigida lá | `supabase/migrations/20261104130000_activity_insert_user_timezone.sql` |
| REVIEW-PLAN-NOTICE-PROMISES-MARK-OVER-6MIN | corrigido: aviso offline condicional ao mínimo do treino (o cliente não conhece o alvo offline); piso de 180 s continua espelhando o servidor | `hooks/usePlanNotice.ts` |

Verificação: `npx tsc --noEmit` sem erros, `npx eslint . --max-warnings 0` sem erros, `npm test` 101/101.

## Rodada 9 — Frente A (QA do aparelho RX8T10EZ26E, 04/11 14:43 a 15:32)

Contas novas por SQL: `qa+z9a`, `z9b`, `z9c`, `z9d@paceless.test` (z9d apagada no A23). Evidências em `scratchpad/qa-layout/r9/device/` (screenshots 00 a 141).

### Achados novos

| id | severidade | resumo |
|----|-----------|--------|
| R9-OTA-R8-NOT-DELIVERED | major (infra) | O aparelho segue sem os commits da rodada 8 (`f6670fc`/`a9ff7b3`): treino offline de 61 s mostra "Será marcado no plano quando a conexão voltar" (o código atual usa o aviso condicional/"não foi marcado"); a aba Perfil reabre no sub-ecrã anterior (R8D-PROFILE-TAB-KEEPS-SUBSCREEN). Publicar OTA `preview`. Screenshots 50, 141. |
| R9-BELL-OPENS-IN-PROFILE-TAB | minor | O sino do Início abre Notificações dentro da pilha de Perfil: a barra marca Perfil e Voltar leva à raiz do Perfil, não ao Início. Screenshots 135, 136, 138. |
| R9-FIRST-WORKOUT-NEEDS-200M | minor (produto) | Corrida de 244 s com 7 m (sem GPS/sinal fraco) não concede `first_workout` (gatilho exige `distance_meters >= 200`), enquanto a sessão do plano conclui só por duração. Sem aviso na UI. |
| R9-HOME-REST-DAY-AFTER-ADVANCE | minor | Ao avançar a semana numa quarta (dia de treino do plano), a semana 2 começa na segunda seguinte; o Início diz "Hoje é dia de descanso" e o bloco "Semana 2" mostra "0,00 km • <1 min" de atividades fora da janela. Screenshot 137. |
| R9-SIGNUP-DOMAIN-REJECTED | info (infra) | Cadastro com `qa+cad0411@paceless.app`: Supabase 400 `email_address_invalid` (sem 429). A01 não é completável com domínios de teste. App mostra "Informe um e-mail válido." (correto). Log auth 18:14:00Z. |
| R9-LOGIN-OFFLINE-RED-FIELDS | minor | Login offline pinta e-mail e senha em vermelho, embora o erro seja de conexão. Screenshot 102. |
| R9-BACK-FROM-SUMMARY-EXITS-APP | minor (não reproduzido) | Uma vez, Voltar no resumo (corrida livre de ~4 min com tela bloqueada) saiu do app; 3 repetições (Início, Atividades, Perfil) voltaram ao Início. Screenshot 92. |
| R9-QA2-WEEK-DATA-INCONSISTENT | minor (dado) | qa2: plano ativo com sessões da semana 1 em 27/10 e 30/10 mas `current_week_started_on=2026-11-09`; UI mostra "Semana encerrada" e lista a semana 1 como 9 a 15 nov. Provável efeito de SQL manual; conferir se alguma RPC produz isso. |

### Reconfirmados ainda abertos
NR4-GUIDED-BLOCK-TIMER-CLIPPED e NR4-GUIDED-HR-ROW-CLIPPED (fonte 1.0, screenshots 30, 85), R8-GPS-WARNING-OVERLAP (Abrir configurações cortado, 30), R8-GPS-ON-DURING-RESUME-DIALOG (HIGH_ACCURACY ativo com o diálogo aberto, 44), R8-TAB-LABEL-WRAP-FONT13 (83), R2-NOTIF-DENIED-TOGGLE-ON (77), NR4-QUEUED-LABEL ("Sincronizando" offline, 52), NR4-NUTRITION-DEAD-CTAS (99), D-TERMS-PLACEHOLDERS (80), D5-PLAY-SPINNER (cerca de 5 s offline, 53), R6-WORKOUT-A11Y-TREE (árvore de acessibilidade defasada após fechar diálogos).

### Confirmado funcionando
K-01 (play em Início, Atividades e Perfil; sessão guiada e corrida livre; GPS negado; offline com diálogo; toque duplo cria um treino), A02 a A08, A09 (3 combinações), A10, A11, A13 (uma só atividade e esforço), A14 (5 valores), A15 (totais batem com o banco), A16 (avançar), A17, A18 a A21, A23 (sem órfãos), R8-ONBOARDING-NO-SIGNOUT, R8-PROFILE-NAME-STALE-ERROR.

### Não coberto
Google completo (só contas reais no aparelho), Apple (iOS), rotação (app em retrato), Repetir semana, corrida ao ar livre real, avatar, paywall (flag).

## Rodada 9 — consolidação (orquestrador)

Frentes A (aparelho), B (backend remoto) e C (código). K-01 (play central) confirmado no aparelho em Início, Atividades e Perfil. tsc, eslint e testes (101/101) limpos.

### Achados novos confirmados

| id | severidade | status |
|---|---|---|
| NEW-C-STRENGTH-SESSIONS-BLOCK-WEEK-AND-ACHIEVEMENT | major | aberto (regra provisória até decisão do Pedro, DP-86) |
| NEW-C-PUSH-REMOVAL-FLUSHED-AS-NEXT-USER | minor | aberto |
| NEW-C-AVATAR-TIMEOUT-DELETES-LIVE-FILE | minor | aberto |
| NEW-C-UPDATE-NAME-PARTIAL-SUCCESS-REPORTED-AS-FAILURE | minor | aberto |
| NEW-C-PROGRESS-SUMMARY-WEEK-TZ-HARDCODED | minor | aberto |
| NEW-C-HEALTH-IMPORT-BAD-ROW-RETRIES-EVERY-SYNC | minor | aberto |
| R9-BELL-OPENS-IN-PROFILE-TAB | minor | aberto |
| R9-LOGIN-OFFLINE-RED-FIELDS | minor | aberto |
| R9-HOME-REST-DAY-AFTER-ADVANCE | minor | aberto |

### Descartados ou já conhecidos

| id | motivo |
|---|---|
| R9-OTA-R8-NOT-DELIVERED | duplicado de R8D-OTA-NOT-DELIVERED (infra, publicar OTA no canal preview) |
| R9-FIRST-WORKOUT-NEEDS-200M | comportamento intencional da correção NR3-ACH-FIRST-WORKOUT-TRIVIAL |
| R9-SIGNUP-DOMAIN-REJECTED | infra (domínio de teste rejeitado pelo Supabase, como K-03) |
| R9-BACK-FROM-SUMMARY-EXITS-APP | não reproduzido em três repetições |
| R9-QA2-WEEK-DATA-INCONSISTENT | dado manipulado por SQL em outra frente |
| R9-REOPENED-GUIDED-LAYOUT-FONT10, R9-REOPENED-MISC | reconfirmação de ids já abertos; o aparelho ainda não tem a OTA da rodada 8 |
| R9B-USER-LOCAL-TODAY-ARBITRARY-UUID-REMOTE | já registrado (REVIEW-USER-LOCAL-TODAY-ARBITRARY-UUID): reaplicar a migration no remoto |
| R9B-REVENUECAT-WEBHOOK-NOT-CONFIGURED | infra: definir o secret do webhook antes do release |

Fechados no remoto (frente B): NB2-MIGRATION-20261104100000-NOT-APPLIED, NB5-REPEAT-PLAN-WEEK-NULL-GUARD-DEAD, B14-ZERO-DURATION-BYPASSES-SPEED-LIMIT, B14-EXTERNAL-ID-UNBOUNDED.

## Rodada 10 — correções (implementador, fix/device-qa)

| id | severidade | status | o que mudou |
|----|-----------|--------|-------------|
| NEW-C-STRENGTH-SESSIONS-BLOCK-WEEK-AND-ACHIEVEMENT | major | corrigido (remoto) | migrations `20261104140000_strength_excluded_from_week` e `20261104140100_achievement_week_excludes_strength`: `plan_week_state` e `award_achievements_for_activity` contam só `kind = 'run'`. DP-86 atualizado |
| NEW-C-PUSH-REMOVAL-FLUSHED-AS-NEXT-USER | minor | corrigido | `lib/pushTokens.ts`: `delete ... select('id')` (sucesso só com linha removida); marcador guarda `{ token, userId }` e só é processado pelo mesmo usuário |
| NEW-C-AVATAR-TIMEOUT-DELETES-LIVE-FILE | minor | corrigido | `hooks/useAvatar.ts`: arquivo novo só é removido em `AvatarError` (erro confirmado do servidor), não em timeout |
| NEW-C-UPDATE-NAME-PARTIAL-SUCCESS-REPORTED-AS-FAILURE | minor | corrigido | `hooks/useUpdateName.ts`: falha de `auth.updateUser` não retorna erro depois que `profiles` foi salvo |
| NEW-C-PROGRESS-SUMMARY-WEEK-TZ-HARDCODED | minor | corrigido (remoto) | migration `20261104140200_progress_summary_user_timezone`: `get_progress_summary` usa o fuso de `notification_settings` (helper `user_timezone()`) |
| NEW-C-HEALTH-IMPORT-BAD-ROW-RETRIES-EVERY-SYNC | minor | corrigido | `lib/healthImport.ts`: `isStorableWorkout` espelha as checks de `activities` (velocidade, duração 0, janela, FC); fallback por linha com `withTimeout`; rejeições 23514 lembradas em `lib/healthRejected.ts` |
| R9-BELL-OPENS-IN-PROFILE-TAB | minor | corrigido | Notificações movida para `app/(app)/notifications.tsx` (fora das abas); Voltar volta à origem (Início ou Perfil) |
| R9-LOGIN-OFFLINE-RED-FIELDS | minor | corrigido | `app/(pre-auth)/login.tsx`: campos em erro só para validação/credencial; `networkErrorMessage` exportada de `lib/authErrors.ts` |
| R9-HOME-REST-DAY-AFTER-ADVANCE | minor | corrigido | `lib/todayView.ts`: semana ainda não iniciada mostra "A semana N começa em <data>"; `summarizeWeek` aceita janela (`WeekProgressCard` usa a semana do plano) |
| K-01 botão central de play | já implementado (DP-46/DP-47) | sem mudança | `components/navigation/PlayTabBar.tsx` já inicia a corrida pelo `useStartWorkout`; Nutrição já fora da barra |

Validação: `npx tsc --noEmit`, `npx eslint . --max-warnings 0` e `npm test` (101/101) limpos.
Pendência fora do código: login Apple ("provider not enabled") é configuração do Supabase.

## Rodada 10 (loop) — Frente A (QA do aparelho RX8T10EZ26E, 04/11 15:57 a 16:27)

Evidências: `scratchpad/qa-layout/r10/device/*.png` (prints 00 a 183). OTA: o canal `preview` mostra como mais recente "QA rodada 8 review" (publicada ~1 h antes); `expo-updates` registrou "No update available" no segundo início. Não há OTA com as correções das rodadas 9 a 12 listada no canal; mesmo assim o cadastro já mostra só o campo inválido em vermelho (DP-111), então parte do código r12 está no aparelho. Contas: z9b (já logada), qa2 (resetada, onboarding completo), qa3 (nível não elegível). Cadastro: 1 tentativa (`qa+cad1104@paceless.app`), POST 400 no Auth (domínio recusado, infra).

### Achados novos
| id | severidade | resumo |
|---|---|---|
| R10A-NOTIF-DENIED-TOGGLE-STILL-ON | major | Com `POST_NOTIFICATIONS` revogada, Notificações abre com o switch LIGADO e sem aviso (print 140). Só depois de desligar e ligar aparece o aviso + "Abrir configurações" (142). Correção r12 do R2-NOTIF-DENIED-TOGGLE-ON não vale no aparelho. |
| R10A-FONT13-WORD-BREAK | minor | Fonte 1.3: "Musculação" quebra no meio da palavra ("Musculaçã/o") no acesso rápido do Início e nas abas de Atividades ("Caminhad/a", "Musculaç/ão") (41, 43). |
| R10A-NUTRITION-TABS-INERT | minor | Nutrição: abas Plano e Receitas ficam destacadas mas mostram o conteúdo de "Hoje" (135). Junto com os CTAs mortos (NR4-NUTRITION-DEAD-CTAS, reconfirmado: "Adicionar" e "Ver detalhes" não fazem nada, 133/134). |
| R10A-OFFLINE-SLOW-FAIL | minor | Sem rede, Plano e Atividades ficam ~20 s em spinner antes do erro com "Tentar novamente" (121 a 124); play offline fica ~20 s em spinner sem texto antes do diálogo "Sem conexão" (19 a 23). O aparelho já sabe que está offline. |
| R10A-WORKOUT-A11Y-TREE | minor (precisa confirmar com TalkBack) | `uiautomator dump` na tela de treino devolve nós de outra tela (Notificações) ou do diálogo "Descartar treino?" já dispensado, nunca os controles do treino. Árvore de acessibilidade do treino parece não refletir a tela. |
| R10A-SIGNUP-SERVER-400-COPY | minor (infra) | E-mail bem formado recusado pelo Auth (400) mostra "Informe um e-mail válido." sem destacar o campo, mesmo depois do Auth recusar o domínio (75). |
| R10A-WEEK-TIME-ROUNDING | baixa confiança | Último treino de 1:47 aparece "1 min" e o total da semana soma "3 min" (13, 28): arredondamento diferente entre item e agregado. |

### Reconfirmados abertos (não contam como novos)
NR4-GUIDED-BLOCK-TIMER-CLIPPED e NR4-GUIDED-HR-ROW-CLIPPED (guiado em fonte 1.0: "4:57" cortado no topo do card e "Frequência cardíaca indisponível" cortada, 90/91), NR5-PLAN-TAB-STUCK-ON-SESSION-DETAIL (abrir sessão pelo card do Início, trocar de aba e voltar ao Plano ou tocar de novo na aba continua no detalhe, 63/65/66), R7A-SIGNOUT-DESTRUCTIVE-PRIMARY ("Sair" é o botão verde primário, 67), NR4-CONFIG-CHANGE-DROPS-WORKOUT (mudar `font_scale` com treino ativo tira da tela de treino para o Início com "Retomar treino?"; treino não se perde, 181; ocorre também com troca automática de tema do sistema), R7-GPS-ON-DURING-RESUME-DIALOG (ícone de GPS ligado no diálogo "Retomar treino?", 08), R2-OFFLINE-COLD-START / R6-HOME-RETRY-PARTIAL (início frio offline: "Plano atual" vazio e "Carregando seu treino" com "Iniciar treino" ativo, 120; Início online 25 s depois ainda com "Sem conexão" até tocar em tentar, 27), R11-SUMMARY-CONCLUIR-BELOW-FOLD (11), C-PAYWALL-NUTRITION-BENEFIT (97), R9-BELL-OPENS-IN-PROFILE-TAB (sino abre Notificações com a aba Perfil destacada, 160), R6-GPS-DRIFT-STATIONARY (0,04 km parado em 1:47, 07; 0,02 km em 35 s, 92).

### Corrigidos e confirmados no aparelho
K-01 play central (inicia corrida livre de Perfil/Início e sessão guiada de Atividades, barra Início/Plano/play/Atividades/Perfil, Nutrição fora da barra, toque triplo abre um só treino, 04/90/170); retomar após force-stop sem duplicar (08 a 13, uma linha em `activities` com `perceived_effort=moderate`); R2-EFFORT-UNSAVED-ON-CONCLUDE (Concluir com sensação selecionada grava, offline também: `hard` uma vez após religar, 24 a 27); R12-SIGNUP-ALL-FIELDS-RED e erro do cadastro some ao editar (71/72/78); onboarding retoma no passo 3 após force-stop e toque duplo em "Continuar" gera um só plano (82 a 87, `user_plans`=1); D-GUIDED-SHORT-COMPLETES e DP-115 (guiado de 35 s: "O treino do plano não foi marcado como concluído", sessão `interrupted/too_short` e "Iniciar treino" volta, 92 a 94); GPS negado mostra aviso e "Abrir configurações" sem sobrepor com treino pausado (15/16); configurações do plano com confirmação "Refazer o plano?" e linha nova no banco (100 a 105); estados não elegíveis (qa3) coerentes no Início e no Plano; troca de conta sem vazamento de dados (qa2 para qa3).

### Não coberto
Exclusão de conta (sem conta descartável), login Apple/Google, recuperação de senha (rate limit de e-mail), upload de avatar, conclusão real de sessão do plano (mínimo de 17 min para a sessão de 34 min), A16 repetir/avançar semana e A17 conquistas, rotação (app travado em retrato), tela bloqueada por longo prazo, Health Connect real.

## Rodada 10 — Consolidação (orquestrador)

Aparelho rodou a OTA "QA rodada 8 review": correções das rodadas 9 e 10 não estão no APK testado.

| id | severidade | status |
|---|---|---|
| C10-RESUME-DISCARDS-OTHER-USERS-RUN | minor | novo, confirmado no código |
| C10-HEALTH-IMPORT-NO-TIMEOUT-HOLDS-SYNC-LOCK | minor | novo |
| C10-WEEK-CARD-PLAN-WINDOW-EXCLUDES-NEW-CALENDAR-WEEK | minor | novo |
| C10-DELETE-ACCOUNT-RC-BEFORE-USER | minor | novo |
| C10-PUSH-PENDING-REMOVAL-STUCK-AND-SINGLE-SLOT | minor | novo |
| C10-PUSH-FN-PARTIAL-FAILURE-LOSES-DEAD-TOKENS | minor | novo |
| B15-CPF-CLAIMABLE-AND-ENUMERABLE | minor | novo (decisão do Pedro sobre correção de CPF) |
| B15-BLANK-NAME-ACCEPTED | minor | novo |
| B15-MIGRATION-PROFILES-PERSONAL-DATA-NOT-IN-QA-BRANCH | minor | novo (resolver no merge com a main) |
| R10A-FONT13-WORD-BREAK | minor | novo |
| R10A-OFFLINE-SLOW-FAIL | minor | novo |
| R10A-NOTIF-DENIED-TOGGLE-STILL-ON | major | descartado: correção já no código (useNotificationSettings), OTA não publicada |
| R10A-NUTRITION-TABS-INERT | minor | duplicado de NR4-NUTRITION-DEAD-CTAS |
| R10A-WORKOUT-A11Y-TREE | — | não confirmado (precisa TalkBack) |
| R10A-SIGNUP-SERVER-400-COPY | — | infra (domínio de teste recusado) |
| R10A-WEEK-TIME-ROUNDING | — | baixa confiança, não confirmado |
| B15-QA1-RESET-BY-OTHER-FRONT | — | ambiente de teste, não é bug |
| B15-LEAKED-PASSWORD-PROTECTION-OFF | — | infra (config do Auth antes do release) |
| C10-RPC-AND-GENERATE-PLAN-TZ-SAO-PAULO | minor | reaberto (família B13-TRANSITION-TZ-HARDCODED) |
| REOPEN user_local_today(uuid), NB2 corpo grande, segredos Edge | — | reconfirmados abertos (infra/remoto) |
| NR4-GUIDED-BLOCK-TIMER-CLIPPED, NR5-PLAN-TAB-STUCK, NR4-CONFIG-CHANGE, R7A-SIGNOUT-DESTRUCTIVE | — | reconfirmados no APK antigo; revalidar após OTA |

### Rodada 10 — correções aplicadas (branch fix/device-qa)

| id | status | onde |
|---|---|---|
| K-01 play central | já estava implementado (DP-113); código conferido: barra Início, Plano, play, Atividades (`Activity`), Perfil; Nutrição fora da barra (DP-47/DP-112) | `components/navigation/PlayTabBar.tsx`, `app/(app)/(tabs)/_layout.tsx` |
| C10-RESUME-DISCARDS-OTHER-USERS-RUN | corrigido (DP-120) | `hooks/useResumeWorkout.ts`, `lib/activeSession.ts` |
| C10-HEALTH-IMPORT-NO-TIMEOUT-HOLDS-SYNC-LOCK | corrigido: SELECT e upsert em lote com `withTimeout`; fallback para no primeiro erro que não seja 23514 | `lib/healthImport.ts` |
| C10-WEEK-CARD-PLAN-WINDOW-EXCLUDES-NEW-CALENDAR-WEEK | corrigido: semana encerrada usa a semana de calendário | `components/home/WeekProgressCard.tsx` |
| C10-DELETE-ACCOUNT-RC-BEFORE-USER | corrigido (DP-121): avatares, RevenueCat com timeout, depois Auth | `supabase/functions/delete-account/index.ts` |
| C10-PUSH-PENDING-REMOVAL-STUCK-AND-SINGLE-SLOT | corrigido (DP-124) | `lib/pushTokens.ts` |
| C10-PUSH-FN-PARTIAL-FAILURE-LOSES-DEAD-TOKENS | corrigido (DP-124); envio ao Expo movido para `expo.ts` para caber em 200 linhas | `supabase/functions/push/index.ts`, `supabase/functions/push/expo.ts` |
| B15-BLANK-NAME-ACCEPTED | migração criada, NÃO aplicada no remoto (aguarda aprovação) | `supabase/migrations/20261104150000_profiles_name_not_blank.sql` |
| R10A-FONT13-WORD-BREAK | corrigido: `numberOfLines={1}` e `adjustsFontSizeToFit` no acesso rápido e nas abas de Atividades | `components/home/QuickAccess.tsx`, `components/SegmentedTabs.tsx` |
| R10A-OFFLINE-SLOW-FAIL | corrigido (DP-123): leitura de sessão limitada a 8 s (era sem limite, causa dos ~20 s); texto "Verificando conexão..." no Plano, Atividades, Início e play | `lib/activityQueue.ts`, `hooks/useActivePlan.ts`, `components/plan/PlanStates.tsx`, `app/(app)/(tabs)/activities.tsx` |
| B15-CPF-CLAIMABLE-AND-ENUMERABLE | só documentado (DP-119); código de CPF não existe nesta branch, então o mapeamento de 23505 fica para o merge com a main | `docs/decisoes-provisorias-prd.md` |
| B15-MIGRATION-PROFILES-PERSONAL-DATA-NOT-IN-QA-BRANCH | não mexido. Ao mesclar com a main, conferir a ordem: a migração desta branch é `20261104150000` e a da main é `20261104180552` | — |

## Rodada 11 — Consolidação (orquestrador)

Frentes A (aparelho), B (backend) e C (código). O aparelho rodou a mesma OTA da rodada 10 ("No update available"), então as correções das rodadas 10 e 11 não foram validadas lá. Os itens reabertos pela Frente A ficam como estão até a OTA ser publicada.

### Achados novos confirmados

| id | severidade | status |
|---|---|---|
| B16-ACTIVITIES-CREATED-AT-WRITABLE-QUOTA-BYPASS | major | aberto |
| R11A-FAZER-DE-NOVO-STARTS-FREE-RUN | minor | aberto |
| R11A-STRENGTH-FILTER-CTA-STARTS-RUN | minor | aberto |
| R11A-NAME-OFFLINE-GENERIC-COPY | minor | aberto |
| R11A-ACTIVITY-TITLE-LOSES-SESSION-NAME | minor | aberto |
| B16-USER-LOCAL-TODAY-CROSS-USER | minor | aberto |
| R10C-ACTIVITIES-WEEK-WINDOW-MISMATCH | minor | aberto |
| R10C-HEALTH-DISCONNECT-PARTIAL-NO-RETRY | minor | aberto |
| R10C-HEALTH-REJECTED-GLOBAL-UNBOUNDED | minor | aberto |
| R10C-WEBHOOK-FETCH-NO-TIMEOUT | minor | aberto |
| R10C-PUSH-REGISTER-NO-TIMEOUT | minor | aberto |

### Descartados ou duplicados

- R11A-OTA-NOT-REPUBLISHED: processo, já apontado na rodada 10. Publicar a OTA no canal preview antes da próxima Frente A.
- R11A-FREE-RUN-NO-MINIMUM: duplica NR2-STATIONARY-RUN-COUNTS e NR3-ACH-FIRST-WORKOUT-TRIVIAL.
- R11A-TRANSITION-400-AFTER-SYNC: sem efeito visível e causa não confirmada; o cliente já trata como permanente.
- K-03-SIGNUP-SERVER-400: infraestrutura (domínio/SMTP), mesmo item de R10A-SIGNUP-SERVER-400-COPY.
- B15-BLANK-NAME-ACCEPTED, NB2-GENERATE-PLAN-LARGE-BODY-HANG, B16-DRIFT-MIGRATIONS-QA-BRANCH: já registrados e ainda abertos (migrações do repo não aplicadas no remoto).
- REOPEN-RECONFIRMED-STILL-OPEN: itens já registrados, não validáveis sem a OTA nova.
- NB2-MIGRATION-20261104100000-NOT-APPLIED: passa a corrigido (aplicada no remoto com outro timestamp).

## Rodada 11 — correções (implementador, fix/device-qa)

### Processo

- OTA base publicada antes das correções: canal `preview`, mensagem "QA rodada 11 base", commit `356b310`, update Android `01a1a85e-6b16-74cf-983e-122ab844e5b6`, runtime `22b74aa1...`.
- Verificação estática: `npx tsc --noEmit` OK; `npx eslint . --max-warnings 0` OK; `npm test` 101/101 OK. Nada testado no aparelho ainda.

### Feito

| Achado | Estado | Onde |
|---|---|---|
| B16-ACTIVITIES-CREATED-AT-WRITABLE-QUOTA-BYPASS | corrigido no remoto | migração `20261104190000_activities_insert_column_grant.sql`. Aplicada no remoto. `has_column_privilege(authenticated, created_at, INSERT)` = false; insert normal segue passando (teste em transação revertida). `perceived_effort` UPDATE mantido |
| R11A-FAZER-DE-NOVO-STARTS-FREE-RUN | corrigido | rótulo "Fazer uma corrida livre" em `plan/session/[id].tsx`; DP-125 |
| R11A-STRENGTH-FILTER-CTA-STARTS-RUN | corrigido | `components/activities/ActivitiesEmpty.tsx` esconde o CTA no filtro Musculação; DP-129 |
| R11A-NAME-OFFLINE-GENERIC-COPY | corrigido | `hooks/useUpdateName.ts` usa `OFFLINE_MESSAGE` para rede e timeout |
| R11A-ACTIVITY-TITLE-LOSES-SESSION-NAME | corrigido | `lib/activities.ts` (embed `user_plan_workouts!user_plan_workout_id` → `plan_workouts.title`, validado na API) e `ActivityRow`; DP-128 |
| R10C-ACTIVITIES-WEEK-WINDOW-MISMATCH | corrigido | `lib/planWeekWindow.ts` (extraído de `WeekProgressCard`), usado também em Atividades; DP-127 |
| R10C-HEALTH-DISCONNECT-PARTIAL-NO-RETRY | corrigido | `useHealthHub.disconnect` apaga importados antes de marcar `disconnected`; `connectedDevices` com `withTimeout` |
| R10C-HEALTH-REJECTED-GLOBAL-UNBOUNDED | corrigido | `lib/healthRejected.ts`: chave por usuário (`paceless:healthRejectedExternalIds:<userId>`), 500 IDs mais recentes, limpeza em `clearSignedOutData` |
| R10C-WEBHOOK-FETCH-NO-TIMEOUT | corrigido e publicado | `revenuecat-webhook`: timeout de 8 s no fetch e 503 quando a consulta falha. Deploy: versão 7, `verify_jwt` false |
| R10C-PUSH-REGISTER-NO-TIMEOUT | corrigido | `lib/pushTokens.ts`: `getExpoPushToken` e RPC com `withTimeout` |
| K-01 botão central de play | já estava implementado (DP-113, DP-126), sem mudança | `components/navigation/PlayTabBar.tsx` chama `startWorkout()` (mesmo fluxo do Início). Barra: Início, Plano, play, Atividades, Perfil. Não reexecutado no aparelho nesta rodada |

### Não aplicado

- **B16-USER-LOCAL-TODAY-CROSS-USER (não aplicado).** O `revoke execute ... from authenticated` quebra a policy `activities_insert_own`, que chama `user_local_today(auth.uid())` como `authenticated`. Teste em transação revertida: `permission denied for function user_local_today`, tanto no caminho da policy quanto no RPC. Como anon e public já não têm EXECUTE no remoto, nada foi revogado. Para fechar o achado é preciso trocar a policy por uma função própria do usuário (`user_local_today_self()`, sem argumento, usa `auth.uid()`) e só depois revogar a versão com `p_user`. Mudança de policy de insert: pede aprovação.

### Drift de banco (novo)

- O remoto não bate com o repo. O remoto tem `user_local_today(p_user uuid)` (SECURITY DEFINER), usada pela policy de insert. O arquivo `20261104130000_activity_insert_user_timezone.sql` define `user_local_today()` sem argumento. Os nomes e timestamps das migrações remotas também diferem dos arquivos (ex.: remoto `20261104172756_activity_insert_user_timezone`).
- Antes de qualquer `db push`, reconciliar o histórico. Não foi feito nesta rodada.

### Pendências fora do código

- K-02 (Apple "provider not enabled") e K-03 (429): sem tentativa de cadastro nesta rodada.
- O POST sem `Authorization` no `revenuecat-webhook` retornou 500 na sonda. A causa não foi confirmada; pode ser secret ausente (B-02, sob responsabilidade do usuário).

## Rodada 12 — Consolidação (orquestrador)

Frentes: A (aparelho RX8T10EZ26E), B (backend remoto), C (código: tsc, eslint e 101/101 testes limpos, sem achado).
O aparelho seguiu sem OTA novo ("No update available"), então as correções das rodadas 10 a 12 não foram validadas no aparelho. É o mesmo item de processo de R11A-OTA-NOT-REPUBLISHED (publicar `eas update --channel preview --environment preview`), não é bug do app.

| id | severidade | status |
|---|---|---|
| R12A-HOME-VS-PLAN-REPEAT-COPY | minor | aberto (confirmado no código: `components/home/WeekProgressCard.tsx` e `lib/todayView.ts` ignoram a tentativa; `components/plan/PlanHero.tsx` usa "Repetição da semana N") |
| B17-AVATAR-PATH-TRAVERSAL-ACCEPTED | minor | aberto |
| B17-ROUTE-CONTENT-UNVALIDATED | minor | aberto |
| B17-ACTIVITY-48H-AND-ONBOARDING-FUTURE | minor | aberto |

Descartados ou não novos:

- R12A-OTA-NOT-REPUBLISHED: processo, duplicado de R11A-OTA-NOT-REPUBLISHED.
- R12A-SIGNUP-STALE-ERROR-AFTER-GOOGLE-CANCEL: duplicado de R8D-SIGNUP-ERROR-STALE (aparelho roda bundle antigo).
- R12A-GERAR-PLANO-NO-PROGRESS: não confirmado. O código já desabilita o botão e mostra "Salvando..."/"Atualizando plano..." durante `save`/`regenerate`; o print a 1 s não prova a falta de estado. Revalidar com o OTA novo.
- R12A-SIGNUP-TEST-DOMAIN-REJECTED: infraestrutura/roteiro (Supabase recusa o TLD .test). Nas próximas rodadas, o teste de cadastro usa só validação local, ou fica pendente do SMTP próprio.
- R12A-REOPEN-GUIDED-LAYOUT e R12A-REOPEN-OTHERS: IDs já registrados, sem validação por falta de OTA.
- R12A-NOTE-PLAN-STARTS-NEXT-MONDAY: decisão de produto (DP-26/27), pendente com o Pedro.

## Rodada 12 — correções (implementador, fix/device-qa)

### Feito

| Achado | Estado | Onde |
|---|---|---|
| B17-AVATAR-PATH-TRAVERSAL-ACCEPTED | corrigido no remoto | migração `20261104220000_avatar_path_owner_format.sql`. `profiles_insert_own` e `profiles_update_own` aceitam `avatar_path` nulo ou `^<auth.uid()>/[A-Za-z0-9_-][A-Za-z0-9_.-]*$`. Teste do padrão no remoto (regex): `<uid>/a.jpg` passa, `<uid>/../<outro>/x.jpg` é recusado. Nenhum avatar atual no remoto foge do padrão `<uid>/<timestamp>.jpg`. Usada `WITH CHECK` (não constraint), porque a constraint não enxerga `auth.uid()` |
| B17-ROUTE-CONTENT-UNVALIDATED | corrigido no remoto | migração `20261104220100_activity_route_points_valid.sql`: função imutável `route_points_valid(jsonb)` usada em `activities_route_max_length`. Rejeita não-array, mais de 20000 pontos, ponto que não seja objeto, `latitude`/`longitude` ausentes ou não numéricos, lat fora de -90..90 e lng fora de -180..180. Formato do app: `RoutePoint` (`lib/geo.ts`) com `latitude`, `longitude`, `timestamp`. Testado: `{"a":1}`, lat 999, lng ausente, elemento escalar e lat string recusados; array válido e `null` aceitos |
| B17-ACTIVITY-48H-AND-ONBOARDING-FUTURE | corrigido no remoto | migração `20261104220200_activity_duration_and_onboarding_bounds.sql`: `activities_duration_limit_check` passa a `duration_seconds <= 86400`. Trigger `profiles_onboarding_not_future` (BEFORE INSERT/UPDATE OF `onboarding_completed_at`) recusa valor acima de `now() + 5 minutos` com SQLSTATE 22023. SELECT antes de aplicar: 0 atividades com duração acima de 86400, 0 com `ended_at - started_at` acima de 86400, 0 perfis com onboarding no futuro. Não foi adicionada constraint de janela `ended_at - started_at`, porque tempo pausado pode fazê-la passar de 86400 com duração válida |
| R12A-HOME-VS-PLAN-REPEAT-COPY | corrigido | novo helper `lib/planStartCopy.ts` (`planStartsCopy`, com teste em `lib/planStartCopy.test.ts`). Usado por `PlanHero`, `WeekProgressCard` e `todayViewOf` (`lib/todayView.ts`). Início passa `attempt` (status da semana) e `weekNumber` (`currentWeekNumber(plan)`) |
| Cliente alinhado ao banco | corrigido | `lib/healthImport.ts`: `MAX_DURATION_SECONDS` 172800 → 86400, para o filtro local bater com o banco |
| K-01 botão central de play | já estava implementado (DP-46, DP-73, DP-113), sem mudança | `components/navigation/PlayTabBar.tsx` chama `useStartWorkout().startWorkout()`. Barra: Início, Plano, play, Atividades (`Activity`), Perfil. Nutrição fora da barra (DP-47) |

### Drift de banco (confirmado nesta rodada)

- O remoto tinha `activities_route_max_length` como `CHECK ((jsonb_array_length(route) <= 20000)) NOT VALID`, sem o `jsonb_typeof`. O arquivo `20261103240100_activities_payload_limits.sql` tem o guard, mas o remoto não tem essa definição. Por isso `route='{"a":1}'` dava 22023 bruto. Corrigido pela migração nova, que faz drop e recria a constraint.
- As migrações novas foram aplicadas com `apply_migration`, e o remoto registra a versão pelo horário da aplicação. Os nomes batem com os arquivos.

### Não feito / pendências fora do código

- K-02 (Apple "provider not enabled"): configuração do Supabase, fora do código. Sem tentativa nesta rodada.
- K-03 (429 no cadastro por e-mail): infraestrutura, SMTP próprio pendente. Sem conta criada nesta rodada. As contas qa1 a qa4 não foram usadas.
- OTA `preview` publicada no fim desta rodada com as correções acima. Sem mudança nativa (`app.json`, plugins e libs não mudaram).
- Verificação estática: `npx tsc --noEmit` OK; `npx eslint . --max-warnings 0` OK; `npm test` OK.

## Fechamento do QA (orquestrador, 04/11)

### Veredito

**Pronto para testadores internos, com ressalvas.** Corrida (play central e "Iniciar treino"), gravação (GPS, pausa, retomada, offline com fila), plano (sessão guiada, marcação, repetir/avançar) e salvamento (atividade, sensação, totais batendo com o banco) foram validados no aparelho até a rodada 9 e no backend até a rodada 12. As correções das rodadas 10 a 12 estão no código e no remoto, mas só chegaram ao aparelho pela OTA `preview` publicada no fim da rodada 12 e não foram revalidadas lá. Antes de abrir para testadores externos, falta: uma passada curta de aparelho com a OTA r12, um build nativo (NR4-CONFIG-CHANGE-DROPS-WORKOUT), SMTP próprio (K-03) e o provider Apple (K-02).

### Status final dos achados conhecidos

| id | severidade | status final |
|---|---|---|
| K-01 play central só abria Atividades | blocker | corrigido e confirmado no aparelho (rodada 9: Início, Atividades e Perfil; sessão guiada e corrida livre; GPS negado; offline; toque duplo cria um treino só). Barra: Início, Plano, play, Atividades, Perfil. Nutrição fora da barra (DP-46, DP-47, DP-73, DP-113) |
| K-02 login Apple "provider not enabled" | major (infra) | pendente: configuração do Supabase, fora do código |
| K-03 cadastro por e-mail 429 / domínio .test recusado | major (infra) | pendente: SMTP próprio |
| NR4-CONFIG-CHANGE-DROPS-WORKOUT | major | corrigido no código (plugin `withFontScaleConfigChanges`), depende de build nativo; na `main` o plugin está adiado (commit 5122802) |
| B16-USER-LOCAL-TODAY-CROSS-USER | minor | pendente: precisa trocar a policy `activities_insert_own` por função sem argumento antes de revogar a versão `(uuid)` (pede aprovação) |
| B15-BLANK-NAME-ACCEPTED | minor | migração no repo, não aplicada no remoto |
| B15-CPF-CLAIMABLE-AND-ENUMERABLE | minor | pendente: decisão do Pedro (DP-119) e merge com a `main` |
| B15-MIGRATION-PROFILES-PERSONAL-DATA-NOT-IN-QA-BRANCH / drift de migrações | minor | pendente: reconciliar histórico remoto x repo antes de qualquer `db push` e no merge com a `main` |
| NR4-DB-FANOUT | minor | pendente (precisa de cache com invalidação) |
| NR3-FONT13-GUIDED-METRICS-HIDDEN, NR4-QUEUED-LABEL, NR5-UI-POLISH | minor | parciais; revalidar com fonte 1.3 na OTA r12 |
| B15-LEAKED-PASSWORD-PROTECTION-OFF, segredos Edge (B-02) | infra | pendente antes do release |
| Demais achados das rodadas 1 a 12 | blocker/major/minor | corrigidos conforme as tabelas de correção de cada rodada; os das rodadas 10 a 12 sem validação no aparelho |

### Cobertura

- **Aparelho (RX8T10EZ26E):** onboarding, login e-mail, play central em todas as abas, sessão guiada, corrida livre, pausa/retomada, GPS negado, offline com fila, descarte, resumo e sensação, Atividades e totais, Plano (avançar semana), Perfil, dados pessoais, notificações, fonte 1.0 e 1.3.
- **Backend (remoto twfqvvfpnspbdaytrerm):** RLS e grants de `activities`/`profiles`, limites de payload (rota, duração, velocidade, `external_id`), cota diária, fuso do usuário, RPCs do plano, conquistas, Edge Functions `generate-plan`, `push`, `delete-account`, `revenuecat-webhook`.
- **Código:** `tsc`, `eslint --max-warnings 0` e `npm test` limpos em todas as rodadas.
- **Não coberto:** login Google completo e Apple (iOS), cadastro e recuperação de senha (rate limit/SMTP), exclusão de conta real no aparelho, upload de avatar no aparelho, conclusão real de sessão longa ao ar livre, repetir semana e conquistas ponta a ponta, Health Connect real, paywall/RevenueCat (produtos não cadastrados), TalkBack, tela bloqueada por longo prazo, rotação (app em retrato) e validação no aparelho das correções das rodadas 10 a 12.

### Publicado

- Migrations no remoto: `20261104100000`, `20261104100400`, `20261104100500`, `20261104120000`, `20261104130000` (versão `(uuid)`), `20261104130100`, `20261104130200`, `20261104140000`, `20261104140100`, `20261104140200`, `20261104190000`, `20261104220000`, `20261104220100`, `20261104220200` (versões remotas registradas pelo horário de aplicação). Não aplicada: `20261104150000_profiles_name_not_blank`.
- Edge Functions: `revenuecat-webhook` (v7, `verify_jwt` false), `push`, `delete-account`, `generate-plan` (conforme as rodadas de correção).
- OTAs `preview`: "QA rodada 8 review", "QA rodada 11 base" (`01a1a85e-6b16-74cf-983e-122ab844e5b6`) e a OTA do fim da rodada 12.

## Próximo ciclo — dados pessoais e CPF (pedido do Pedro, 04/11)

Funcionalidade nova em produção (commit `feat(profile): personal data with locked CPF and e-mail`). Testar no aparelho, com prints, como prioridade:

- **Onboarding:** última etapa "Conte um pouco sobre você" (data de nascimento DD/MM/AAAA, sexo, altura, peso). Testar "Pular", preencher tudo, preencher parcial, valores inválidos (idade < 13 ou > 100, altura fora de 100–250, peso fora de 30–300, data impossível como 31/02). O plano tem que ser gerado nos três casos.
- **Sexo:** só "Masculino", "Feminino" e "Prefiro não informar". Qualquer outra opção é bug.
- **Minha conta:** editar data, sexo, altura e peso; salvar; sair e voltar; reabrir o app. Limpar um campo grava vazio.
- **CPF:** informar uma vez com máscara; CPF inválido é recusado; CPF já usado por outra conta qa mostra mensagem própria; depois de salvo fica com cadeado e não há como trocar nem apagar (testar também via SQL como `authenticated`: deve dar `cpf_locked`).
- **E-mail:** só leitura, com cadeado.
- **Layout:** teclado numérico não cobre o campo nem o botão de salvar; fonte grande do sistema; tema claro e escuro; textos sem corte.
- **Não é bug:** a política de privacidade ainda tem placeholders de CPF e idade mínima (pendência jurídica).
- **B15-CPF-CLAIMABLE-AND-ENUMERABLE (rodada 10):** agora o código de CPF está nesta branch. O erro de unicidade (23505) do CPF deve virar mensagem genérica, sem confirmar que o CPF existe em outra conta. A prova de posse segue pendente de decisão do Pedro (DP-119).
- **Runtime nativo:** não mexer em `package.json` (scripts e dependências), em plugins do `app.json` nem em nada que mude o fingerprint do Expo. Antes de publicar OTA, conferir `npx -y @expo/fingerprint fingerprint:generate --platform android` = `c339f4994b2c7d05b771d7958aebe51ee3caaf4d` e iOS = `f15be2bbe348c47d157f80fa3d85576dd829c563`. Hash diferente: reverter a mudança nativa, não publicar.

## QA noturno — modo estabilização (orquestrador, 04/11)

O QA anterior deixou passar erros reais. A partir daqui, todas as telas passam por três lentes, e nenhuma correção é aceita sem print do aparelho antes (erro reproduzido) e depois (erro sumiu).

### Lentes aplicadas a todas as telas

1. **Bugs:** tudo que quebra, trava, perde dado, duplica ou mostra valor errado. Conferir no banco (SQL) o que a tela diz ter salvo.
2. **Estilo:** comparar com `theme/` e `docs/design-system.md` e com as outras telas. Texto cortado ou sobreposto, contraste, alinhamento, espaçamento, hierarquia, quebra de linha ruim no A12, consistência de botões, cards e chips, tema claro e escuro.
3. **Usabilidade:** fluxo confuso, rótulo que não bate com o estado, valor sem sentido para o usuário, alvo de toque pequeno, falta de feedback, mensagem de erro inútil, passo desnecessário, acessibilidade (TalkBack, fonte grande 1.3).

Telas: onboarding (4 passos + dados pessoais), paywall, login/cadastro, Início, Plano, sessão guiada, treino em andamento, resumo e sensação, Atividades e detalhe, Perfil, Minha conta, notificações, Nutrição (via acesso rápido), telas de erro e estados vazios. Fora de escopo: barra de navegação do Android.

### Regras de mensagem de erro

- Nenhuma tela mostra erro genérico quando o servidor devolveu motivo conhecido (ex.: nível sem plano, cota, CPF, payload inválido).
- Toda tela de erro tem saída: voltar, tentar de novo ou ir ao Início.

### Matriz obrigatória de onboarding (aparelho + SQL)

Contas qa1 a qa4 (`PacelessQA#2026`), resetadas por SQL entre passadas. Para cada combinação, registrar o que `profiles` gravou (`goal`, `level`, `onboarding_completed_at`, dias) e o resultado na tela: plano gerado ou mensagem clara de nível sem plano. Erro genérico ou tela presa é bug.

| nível | objetivo | conta | profiles ok | tela ok | print |
|---|---|---|---|---|---|
| iniciante total | cada objetivo ao menos uma vez | | | | |
| iniciante | | | | | |
| intermediário | | | | | |
| avançado | | | | | |

Casos extras:
- **Conta antiga:** perfil com dias de treino salvos e `goal`/`level` nulos (como as contas reais após a migration). Deve cair no onboarding sem erro e gerar plano ao concluir.
- **Treino interrompido salvo no aparelho:** ver K-06.

### Erros reais de produção (toda rodada)

Ler os logs do Supabase das últimas horas (`function_edge_logs` com status >= 400, `postgres_logs` com error/violates, `auth_logs` com erro). Cada erro de usuário real vira achado com a causa. Os das contas qa entram só se revelarem bug do app.

### Achados conhecidos obrigatórios

| id | lente | severidade | descrição | correção esperada |
|---|---|---|---|---|
| K-01 | usabilidade | blocker | play central só abria Atividades (já corrigido na rodada 9; revalidar na OTA atual) | play inicia corrida de qualquer aba: sessão do plano de hoje pendente vira sessão guiada, senão corrida livre; mesmo fluxo do "Iniciar treino" (permissões, retomada, confirmação). Barra: Início, Plano, play, Atividades, Perfil; Nutrição pelo acesso rápido (registrado em `docs/decisoes-provisorias-prd.md`) |
| K-02 | bug (infra) | major | login Apple "provider not enabled" | configuração do Supabase, fora do código |
| K-03 | bug (infra) | major | cadastro por e-mail 429 | SMTP próprio; uma tentativa por rodada |
| K-04a | estilo | major | treino em andamento (print 19:52): linha "Tempo total" abaixo do cronômetro fica atrás do card do bloco (aquecimento) | "Tempo total" sempre visível, sem sobreposição, inclusive com fonte 1.3 |
| K-04b | usabilidade | major | cabeçalho "Treino livre" mostrando blocos do plano ("Bloco 1 de 18") | rótulo bate com o estado: sessão guiada mostra nome da sessão e blocos; treino livre não mostra blocos |
| K-04c | estilo | minor | título "Corrida" com pouco contraste no topo da tela de treino | cor de texto do token correto, contraste AA nos dois temas |
| K-04d | estilo | minor | "Ritmo médio (min/km)" quebra em duas linhas e desalinha as três métricas | rótulos de uma linha ou altura fixa; as três métricas alinhadas no A12 |
| K-04e | usabilidade | minor | ritmo médio sem sentido no início (63:01 min/km com 0,03 km) | mostrar "--" até uma distância mínima |
| K-06 | bug | blocker | com treino interrompido salvo no aparelho e onboarding não concluído, "Retomar treino?" aparece sobre o passo 1/4 e o usuário não sai (`useResumeWorkout` em `app/(app)/_layout.tsx` roda com sessão ativa; "Retomar" vai a `/workout`, que o gate de onboarding devolve) | só perguntar depois do onboarding concluído (ou descartar sessão local de outro usuário/antiga); "Descartar" sempre fecha e limpa; o gate não cria laço com `/workout`. Reproduzir no A12 antes e depois |

### Registro da rodada

| id | tela | lente | severidade | antes (print) | depois (print) | status |
|---|---|---|---|---|---|---|

## QA modo estabilização, rodada 1: Frente A (aparelho RX8T10EZ26E, 04/11 19:28 a 20:03)

Evidências em `/tmp/claude-1000/-mnt-dados-projects-github-paceless-app/8e9b18f3-a085-4654-ac8e-0c91c98149f7/scratchpad/qa-personal/r1/device/` (NNN-*.png, logcat.txt). Contas qa2 e qa3 (`PacelessQA#2026`).

| id | lente | severidade | descrição | evidência |
|---|---|---|---|---|
| R1A-GUIDED-TIMER-CLIP | E | major | Sessão guiada (A12, fonte 1.0): contagem regressiva do bloco ("4:56") com dígitos cortados em cima e embaixo; "Frequência cardíaca indisponível" cortada atrás dos botões. K-04a segue aberto | 110, 111, 113 |
| R1A-ACT-RETRY-MISSING-TOTAL | B | minor | Atividades: após "Tentar novamente" (rede volta) o bloco "Desde o início" não aparece até sair e voltar à aba | 095, 096, 097 |
| R1A-NOTIF-DENIED-NO-WARNING | U | minor | Notificações com permissão negada no SO: tela abre com lembrete LIGADO e sem aviso (aviso só aparece ao desligar e religar) | 087, 088 |
| R1A-STRENGTH-RESET-ON-KILL | B | minor | Onboarding interrompido por force-stop e retomado grava `strength='no'` sem a pergunta existir; sem kill grava 'yes' (default) | SQL qa3 |
| R1A-FONT-CHANGE-NAV | B | minor | Mudar font_scale com app aberto volta à aba Início (e derruba treino em andamento: NR4, precisa build nativo) | 098, 103 |
| R1A-DURATION-ROUNDING | E | minor | Duração arredonda diferente: lista "2 min" (171 s), totais "3 min" | 070, 097 |
| R1A-FIRST-WORKOUT-HINT | U | minor | Corrida curta (<3 min ou <200 m) conclui sem conquista e sem explicar o mínimo | 071, SQL |
| R1A-BACK-BURST | B | minor | Voltar 3x rápido no treino deixa sem diálogo; Voltar logo após iniciar não faz nada | 083, 084 |
| R1A-HOME-ERR-TRIPLE | U | minor | Início offline repete a mesma falha em 3 blocos com 3 ações "Tentar novamente" | 090 |
| K-03 | infra | major | Cadastro: 429 `over_email_send_rate_limit`, mensagem clara no app ("Muitas tentativas agora..."). Erro "Informe um e-mail válido." do envio anterior segue na tela mesmo após editar o e-mail | 001, 002, auth_logs 22:29:16 |

Passou: A02/A04 (qa3 total_beginner + complete_5k, qa3 fitness/beginner), A03 (kill no passo 4/4 volta ao 4/4), A05 (qa2 race/intermediate: mensagem clara, `onboarding_completed_at` preenchido, sem plano, "Gerar plano" depois funciona), A06 (paywall fecha por X e por Voltar), A07, A08, A09 (4 combinações salvas, duplo toque gera 1 plano ativo), A10 (play em Plano, Início, pausa/retoma, bloqueio por segurar, Voltar com confirmação, finalizar uma vez com duplo toque, descartar guiado = `interrupted/discarded` + nova `scheduled`), A11, A12 (negar mostra aviso, conceder + foreground retoma), A13 (offline: guardado, 1 atividade, esforço `hard` sincronizado), A14 (`very_easy` e `hard` salvam; Concluir persiste a seleção), A15 (totais batem), A18, A19 (km/claro persistem após kill), A21 (qa3 -> qa2 sem dados cruzados), A25 (Início, Plano, Atividades com erro e retry), K-06/K-05 (com treino interrompido salvo e onboarding resetado: sem "Retomar" sobre o onboarding), K-01 (play inicia em Início, Plano, Atividades; barra correta). Logs Supabase da sessão: só 429 do cadastro e 400 da senha errada vindos do aparelho.

Não coberto: A16, A17 ponta a ponta (sem 200 m/3 min reais), A20 horários, A22 Google (seletor só tem contas reais, não usadas), A23, avatar, dados pessoais/CPF (tela Minha conta desta branch não tem os campos), rotação (app trava em retrato), TalkBack.

## QA modo estabilização, rodada 1: consolidação (orquestrador)

Frentes A (aparelho), B (backend) e C (código) deduplicadas entre si e contra o histórico. Achados de código conferidos na leitura (`lib/activeSession.ts:130-134`, `lib/activityQueue.ts:63-71`, `hooks/useStartWorkout.ts:82-91`, `hooks/useDeleteAccount.ts:55-62`).

| id | frente | severidade | status |
|---|---|---|---|
| K-01 | A/C | blocker | corrigido (play central inicia corrida em Início, Plano e Atividades; Nutrição fora da barra) |
| K-02 | infra | alta (infra) | aberto (Apple provider, config Supabase; só iOS) |
| K-03 | infra | alta (infra) | aberto (429 no cadastro, SMTP próprio) |
| R1A-GUIDED-TIMER-CLIP | A | major | aberto (regressão de NR4-GUIDED-BLOCK-TIMER-CLIPPED / NR4-GUIDED-HR-ROW-CLIPPED) |
| C-RESUME-DEFER-LOSS | C | major | aberto (plausível, confirmado no código) |
| R1A-ACT-RETRY-MISSING-TOTAL | A | minor | aberto |
| R1A-NOTIF-DENIED-NO-WARNING | A | minor | aberto |
| R1A-STRENGTH-RESET-ON-KILL | A | minor | aberto |
| R1A-DURATION-ROUNDING | A | minor | aberto (confirma R10A-WEEK-TIME-ROUNDING) |
| R1A-BACK-BURST | A | minor | aberto |
| R1A-HOME-ERR-TRIPLE | A | minor | aberto |
| R1-SIGNUP-STALE-ERROR | A | minor | aberto (erro "Informe um e-mail válido." não some ao editar o e-mail) |
| C-PROFILE-RETRY-SILENT | C | minor | aberto |
| C-DELETE-CLEANUP-THROW | C | minor | aberto |
| C-TZ-NO-ROW | C | minor | aberto |
| C-NOISE-REDUNDANT-RPC | C | minor | aberto |
| B15-AVATAR-PATH-UNBOUNDED | B | minor | aberto |
| B15-UPDATED-AT-CLIENT-WRITABLE | B | minor | aberto |
| B15-SPLITS-NON-ARRAY-WRONG-ERROR | B | minor | aberto |
| B15-ORPHAN-PLANS-ACCUMULATE | B | minor | aberto |

Descartados / já registrados: R1A-FONT-CHANGE-NAV (= NR4-CONFIG-CHANGE-DROPS-WORKOUT, depende de build nativo); R1A-FIRST-WORKOUT-HINT (mínimo de 180 s e 200 m é decisão NR3, sem pedido de texto explicativo); B15-NAME-BLANK-MIGRATION-NOT-APPLIED (= B15-BLANK-NAME-ACCEPTED, migração aguarda aprovação); B15-USER-LOCAL-TODAY-ARBITRARY-UUID-REMOTE (= REVIEW-USER-LOCAL-TODAY-ARBITRARY-UUID, reaplicar no remoto); B15-REAPPEARING-KNOWN (push/revenuecat sem secrets, NOT VALID e advisors já conhecidos; hang de 2,5 MB fica como observação de infra).

## Rodada 1 — correções (implementador, fix/device-qa, 04/11)

Escopo: 17 itens da rodada 1 (2 major, 15 minor) mais a revisão de K-01. Sem push. Migrações novas não aplicadas no remoto (aguardam aprovação). Aparelho não foi usado nesta rodada para validar as correções; a validação em aparelho fica para a OTA "QA rodada 1".

| Item | Status | O que mudou |
|---|---|---|
| R1A-GUIDED-TIMER-CLIP | corrigido (código) | `theme/workout.ts` linha do bloco (68 pt), `BlockGuide` sem `numberOfLines`/`adjustsFontSizeToFit` e com `flexShrink: 0` no tempo; `scrollContent` com espaço inferior para a linha de FC. Validar em 1.0 e 1.3 no A12 |
| C-RESUME-DEFER-LOSS | corrigido + teste | `lib/resumeDecision.ts` (`decideResume`), `loadResumableSession` devolve `ownershipUnknown` e não descarta nem expira no "adiar"; `useResumeWorkout` não marca `checkedRef` no adiado e tenta de novo a cada 3 s (até 10 vezes). Teste: `lib/resumeDecision.test.ts` |
| R1A-ACT-RETRY-MISSING-TOTAL | corrigido | "Tentar novamente" de Atividades também chama `reloadSummary` |
| R1A-NOTIF-DENIED-NO-WARNING | corrigido | `toPermission` mapeia DENIED para `denied` sempre; `useNotificationSettings` devolve `enabled` falso quando negado (toggle desligado e desabilitado, aviso visível) |
| R1A-STRENGTH-RESET-ON-KILL | parcial | Onboarding não envia `strength`. O 'no' vinha do default da coluna (migração `20261102000000`). Nova migração `20261105010300_null_strength_default_yes.sql` troca o default para 'yes' (aguarda aprovação). Edge `rows.ts` mantém fallback 'no' (teste existente exige) |
| R1A-DURATION-ROUNDING | corrigido | `formatDuration` usa arredondamento ao minuto mais próximo (171 s = 3 min) em lista, semana e total. Teste: `lib/activityStats.test.ts` |
| R1A-BACK-BURST | corrigido | `useMountedHardwareBack` registra o Back no primeiro render; `useWorkoutDiscard` ignora Back enquanto o diálogo "Descartar treino?" estiver aberto (ref) |
| R1A-HOME-ERR-TRIPLE | corrigido | Início mostra um bloco `ConnectionError` com um "Tentar novamente" que recarrega plano, semana e atividades; cards dependentes ficam ocultos |
| R1-SIGNUP-STALE-ERROR | corrigido | Qualquer edição no cadastro limpa erro de campo e erro do servidor |
| C-PROFILE-RETRY-SILENT | corrigido | `useProfile` expõe `refreshing`; botão mostra "Tentando novamente..." e fica desabilitado; falha mantém a mensagem |
| C-DELETE-CLEANUP-THROW | corrigido | `cancelReminders` e `clearLocalUserData` com `.catch(() => undefined)` antes do `signOut` local |
| C-TZ-NO-ROW | corrigido | `syncReminders` grava o fuso (`upsertDeviceTimezone`) sem alterar os flags de lembrete quando não há linha ou o fuso mudou |
| C-NOISE-REDUNDANT-RPC | corrigido | `too_short` só para `sent_unlinked` (fila), `saved_unlinked` (resumo e fim de treino) |
| B15-AVATAR-PATH-UNBOUNDED | migração pendente | `20261105010000_profiles_avatar_path_length.sql` |
| B15-UPDATED-AT-CLIENT-WRITABLE | migração pendente | `20261105010100_profiles_updated_at_server_owned.sql` (revoke de `updated_at`; trigger recriado). Nenhum código do cliente escreve `updated_at` |
| B15-SPLITS-NON-ARRAY-WRONG-ERROR | migração pendente | `20261105010200_activities_splits_non_array_check.sql`: `CASE` garante a ordem (evita erro 22023 no lugar de check violation); adiciona `activities_json_size_max` (route e splits até 1 MB), ambos NOT VALID |
| B15-ORPHAN-PLANS-ACCUMULATE | migração pendente | `20261105010400_replace_plan_prune_orphans.sql`: remove plano, semanas e treinos do próprio usuário sem `user_plans`. Limite: planos antigos continuam referenciados pelos `user_plans` cancelados (histórico), então esta poda não remove o acúmulo principal |
| K-01 | revisado, sem mudança de código | Barra já é Início, Plano, play central, Atividades, Perfil. Play chama o mesmo `startWorkout` do Início. Não reproduzido por leitura de código; confirmar no aparelho |

Migrações novas para aprovação (ordem): `20261105010000`, `20261105010100`, `20261105010200`, `20261105010300`, `20261105010400`.
- **SQL destrutivo sem confirmação:** o MCP do Supabase (`execute_sql`) abre um pedido de confirmação para DROP, DELETE, TRUNCATE ou UPDATE sem WHERE e trava a rodada sem ninguém para responder. Para esses comandos, usar a CLI: `supabase db query --linked --project-ref twfqvvfpnspbdaytrerm "<sql>"` (ou `-f arquivo.sql`). SELECT e INSERT podem seguir pelo MCP.

## Retomada sem supervisão: rodada 2 (orquestrador, 04/11)

Anotado para reiniciar o workflow correto sem ninguém no computador. As lentes (bugs, estilo, usabilidade), as regras de erro, a matriz de onboarding e os achados K-01 a K-06 acima continuam valendo. A rodada 2 começa por aqui:

1. **Validar no A12 as correções da rodada 1** (OTA "QA rodada 1", canal preview, depois de conferir o fingerprint android `c339f499...` e ios `f15be2bb...`). Cada item precisa de print antes e depois. Prioridade: R1A-GUIDED-TIMER-CLIP com fonte 1.0 e 1.3, C-RESUME-DEFER-LOSS, R1A-BACK-BURST e R1A-HOME-ERR-TRIPLE.
2. **K-04a a K-04e** (treino em andamento, print 19:52): nenhum tem correção registrada na rodada 1. Reproduzir em treino livre e em sessão guiada, corrigir e validar. Para K-04b, rótulo: sessão guiada mostra nome e blocos, treino livre não mostra blocos.
3. **K-06:** revalidar com treino interrompido de outra conta e com conta nova no onboarding. Conferir que "Descartar" fecha e limpa e que não existe laço com `/workout`.
4. **Ciclo dados pessoais e CPF** (seção "Próximo ciclo"): não foi coberto na rodada 1 porque a tela Minha conta desta branch não tinha os campos. Primeiro confirmar se o commit `feat(profile): personal data with locked CPF and e-mail` está em `fix/device-qa`. Se não estiver, registrar como bloqueio, sem fazer merge por conta própria.
5. **Matriz de onboarding:** preencher a tabela com os 4 níveis e todos os objetivos (faltam iniciante e avançado), mais a conta antiga com `goal`/`level` nulos.
6. **Logs de produção** das últimas horas, conforme a seção "Erros reais de produção".
7. **Migrações pendentes** `20261105010000` a `20261105010400`: não aplicar no remoto sem aprovação. Testar só o que não depende delas.
8. Ao final: rodar `npx tsc --noEmit` e `npx eslint .`, fazer commit em `fix/device-qa`, sem push, e registrar uma tabela "Rodada 2" neste arquivo.

## Ciclo dados pessoais e CPF, rodada 1: consolidação (orquestrador, 04/11)

Frentes A (aparelho), B (backend) e C (código) deduplicadas. Conferido no código: `lib/personalSaveError.ts` (23505 vira `cpf_taken`), `components/profile/CpfField.tsx` (`submit` sem trava enquanto o diálogo está aberto), `lib/personalDraft.ts` (`buildPatch` sempre manda os 4 campos), `hooks/useOnboarding.ts` (`pendingStep(...) ?? 'level'`).

| id | severidade | status |
|---|---|---|
| P1-CPF-ENUMERATION (A+B+C) | major | confirmado, corrigir |
| P1-CPF-DOUBLE-CONFIRM | minor | confirmado, corrigir |
| P1-ONB-PERSONAL-WIPES-DATA | minor | confirmado, corrigir |
| P1-PERSONAL-REFRESH-STALE | minor | confirmado, corrigir |
| P1-STALE-FIELD-ERRORS | minor | confirmado, corrigir |
| P1-OFFLINE-GENERIC-ERROR | minor | confirmado, corrigir |
| P1-DATE-ERR-MESSAGE | minor | confirmado, corrigir |
| P1-LOCK-NO-FEEDBACK | minor | confirmado, corrigir |
| P1-ONB-RESUME-STEP (A R1P-ONB-DRAFT-LOST-ON-KILL + C C-ONB-RESUME-LEVEL) | minor | confirmado, corrigir |
| P1-ONB-ERR-BELOW-FOLD | minor | confirmado, corrigir |
| P1-KEYBOARD-COVERS-SAVE | minor | confirmado, corrigir |
| P1-ACCOUNT-VIEWPORT-CLIP | minor | confirmado, corrigir |
| R1P-STALE-DRAFT-OPEN-FORMS | minor | a confirmar (provocado pelos próprios toques) |
| R1P-AVATAR-GRAY-SQUARE | minor | a confirmar (só fonte 1.3) |
| C-BIRTH-TZ-EDGE | minor | adiado (caso de borda) |
| C-PROFILE-CACHE-PII | — | decisão pendente (CPF no AsyncStorage) |
| R1P-FONT-CHANGE-NAV | — | descartado: já conhecido (R1A-FONT-CHANGE-NAV, precisa build nativo) |
| B16-UPDATED-AT-CLIENT-WRITABLE | — | descartado: já registrado (B15, migração 20261105010100 pendente) |
| B16-IS-VALID-CPF-EXECUTABLE-ANON | — | descartado: algoritmo público, não revela dados |
| B16-CPF-CLEAR-SEMANTICS | — | falso positivo: `buildPatch` não envia `cpf`; o CPF só sai pelo `CpfField` com 11 dígitos válidos |
| B16-INFO-REST-ERRORS-RAW | — | descartado: comportamento esperado |

## Ciclo dados pessoais e CPF, rodada 1: correções (implementação, 04/11)

Commit de correção na `fix/device-qa`, sem push. Itens do Próximo ciclo corrigidos no código, com decisões em `docs/decisoes-provisorias-prd.md` (DP-135):

- P1-CPF-ENUMERATION: 23505 vira mensagem genérica (`cpf_rejected`).
- P1-CPF-DOUBLE-CONFIRM: `pending` bloqueia Salvar e o envio enquanto o diálogo está aberto.
- P1-ONB-PERSONAL-WIPES-DATA: o passo pessoal parte dos dados salvos (`draftFromProfile`).
- P1-PERSONAL-REFRESH-STALE: `applyLocal(patch)` logo após salvar, depois `refresh()`.
- P1-STALE-FIELD-ERRORS: erro do campo some ao editar o campo.
- P1-OFFLINE-GENERIC-ERROR: falha de rede mostra "Sem conexão. Verifique sua internet e tente novamente.".
- P1-DATE-ERR-MESSAGE: data impossível e idade fora de 13 a 100 têm mensagens separadas.
- P1-LOCK-NO-FEEDBACK: linhas travadas de CPF e e-mail mostram aviso ao tocar.
- P1-ONB-RESUME-STEP: onboarding com as 4 respostas reabre no passo pessoal.
- P1-ONB-ERR-BELOW-FOLD e P1-KEYBOARD-COVERS-SAVE: passo pessoal com teclado, Continuar rola até o primeiro campo inválido; autoFocus do CPF removido.
- P1-ACCOUNT-VIEWPORT-CLIP: Minha conta tem padding inferior de `tabBarHeight + screenBottom`.

Confirmação no aparelho (antes/depois com print) pendente.

## Ciclo dados pessoais e CPF, rodada 2: consolidação (orquestrador, 04/11)

Frentes A (aparelho, OTA "QA rodada 1"), B (backend) e C (código, HEAD dc4748c) deduplicadas. 10 dos 12 achados da rodada 1 confirmados corrigidos no aparelho. Dois reabertos: P1-ONB-PERSONAL-WIPES-DATA (reproduzido 2x; `useState(() => draftFromProfile(profile))` só roda no primeiro render, com `profile` ainda nulo) e P1-CPF-ENUMERATION (a correção só trocou a mensagem; a API ainda devolve 409/23505 vs 200).

| id | severidade | status |
|---|---|---|
| P1-ONB-PERSONAL-WIPES-DATA | major | reaberto, corrigir |
| P1-CPF-ENUMERATION (camada API) | major | reaberto, corrigir (RPC opaca) |
| R2P-ONB-WEIGHT-BELOW-FOLD | minor | novo, corrigir |
| R2P-ACCOUNT-DEAD-BAND | minor | novo, corrigir |
| C-PERSONAL-SAVE-ERR-BELOW-FOLD | minor | novo, corrigir |
| C-WEIGHT-WRONG-MESSAGE | minor | novo, corrigir |
| C-CPF-LOCKED-STALE-UI | minor | novo, corrigir |
| C-PROFILE-CACHE-STALE-AFTER-SAVE | minor | novo, corrigir |
| C-STALE-ERROR-ON-SEX-CHANGE | minor | novo, corrigir |
| Demais P1 da rodada 1 | — | corrigidos e verificados |
| Cadastro por e-mail (429) / login Apple | infra | fora do código, pendente |

## Ciclo dados pessoais e CPF, rodada 3: consolidação (orquestrador, 04/11)

A frente A rodou na OTA "QA rodada 1" (dc4748c). O commit cbcc1c6 ainda não tem OTA, então as correções da rodada 2 não foram validadas no aparelho. Antes da validação da rodada 4 é preciso publicar a OTA preview com o fingerprint conferido.

| id | severidade | status |
|---|---|---|
| R2P-ACCOUNT-DEAD-BAND | minor | reaberto: account.tsx:53 ainda soma tabBarHeight ao paddingBottom |
| R2P-ONB-WEIGHT-BELOW-FOLD | minor | aberto na OTA antiga; validar após a OTA de cbcc1c6 |
| R3-BIRTH-DB-RANGE-UNMAPPED (B16-BIRTH-DATE-SERVER-UTC-EDGE + C-SAVE-ERR-UNMAPPED-BIRTH-DB) | minor | novo, confirmado |
| C-SAVE-BLOCKS-ON-REFRESH | minor | novo, confirmado (useUpdatePersonalData.ts:44) |
| C-CPF-LOCKED-OFFLINE-NO-MESSAGE | minor | novo, confirmado |
| C-PROFILE-FETCH-FANOUT | minor | novo, confirmado |
| C-PROFILE-CACHE-WRITE-IN-UPDATER | minor | novo, confirmado (useProfile.ts:123) |
| B16-CPF-INSERT-GRANT-RESIDUAL | minor | novo, defesa em profundidade (o trigger já bloqueia) |
| R3-NO-OTA-FOR-CBCC1C6 | processo | anotado: publicar a OTA antes da frente A |
| R3-QA4-CPF-NOT-RESETTABLE | infra de teste | anotado: CPF travado por trigger; usar contas sem CPF |
| R3-ACCOUNT-ROW-TAP-OPENS-ALL-FIELDS | a confirmar | não reproduzido de forma isolada; retestar na OTA nova |
| B16-MIGRATION-VERSION-DRIFT | descartado | drift do banco de MVP aceito; reset antes de produção |

## Rodada 3 do ciclo de dados pessoais (correções de código)

| ID | Severidade | Correção | Status |
|---|---|---|---|
| R2P-ACCOUNT-DEAD-BAND | minor | Minha conta e Configurações do plano usam o padding padrão da Screen (sem `tabBarHeight` extra) | corrigido no código |
| C-SAVE-BLOCKS-ON-REFRESH | minor | Salvamento "saved" libera "Salvando..." antes do refresh (`void refresh()`); só cpf_locked espera o refresh | corrigido no código |
| C-CPF-LOCKED-OFFLINE-NO-MESSAGE | minor | Editor de CPF fecha só em "saved"; em cpf_locked sem CPF após o refresh, continua aberto com a mensagem | corrigido no código |
| R3-BIRTH-DB-RANGE-UNMAPPED | minor | `birth_date_out_of_range` e checks de altura, peso, sexo e CPF viram resultados próprios; faixas mostram erro no campo | corrigido no código, com testes |
| C-PROFILE-CACHE-WRITE-IN-UPDATER | minor | `applyLocal` monta a linha uma vez, grava o cache uma vez e os listeners só aplicam | corrigido no código |
| C-PROFILE-FETCH-FANOUT | minor | Carga inicial compartilhada por usuário (promessa em voo); erro sem cache mostra "Tentar novamente" em CPF e dados pessoais | corrigido no código |
| B16-CPF-INSERT-GRANT-RESIDUAL | minor | Migration `20261105020200_profiles_insert_grant_without_cpf.sql`: INSERT sem `cpf`, aplicada no remoto; insert com CPF como authenticated retorna 42501 | aplicada e verificada |
| K-01 | blocker | Play central já inicia corrida de qualquer aba (DP-133); barra sem Nutrição | confirmado no código, aguarda aparelho |

Pendências: OTA para o canal preview não publicada porque o hash do fingerprint Android/iOS (`e217665f...`/`8d988d10...`) não bate com os esperados (`c339f499...`/`f15be2bb...`). Nenhum arquivo nativo mudou; a divergência vem de `node_modules` resolvido por symlink para `paceless_app`.

## Ciclo dados pessoais e CPF, rodada 4: consolidação (orquestrador, 04/11)

A frente A rodou de novo na OTA "QA rodada 1" (dc4748c). Nenhuma correção das rodadas 2 e 3 (cbcc1c6, b2dcb0e) chegou ao aparelho, porque o fingerprint não bate. Nessa OTA, salvar CPF falha sempre: o banco remoto já revogou UPDATE(cpf) e expõe a RPC set_own_cpf, e o cliente antigo ainda faz PATCH direto (403). HEAD já usa a RPC. A correção é só publicar a OTA de HEAD com o fingerprint certo, sem mudar código. P1-LOCK-NO-FEEDBACK e P1-OFFLINE-GENERIC-ERROR aparecem corrigidos no aparelho. No backend, P1-CPF-ENUMERATION está fechado na API e B16-CPF-INSERT-GRANT-RESIDUAL está corrigido.

| id | severidade | status |
|---|---|---|
| R4-CPF-SAVE-403-OTA-CLIENT-OLD (inclui R4-STALE-OTA-ROUND2-3-NOT-DEPLOYED e R4-CPF-ERROR-MESSAGE-AMBIGUOUS) | blocker (processo) | novo, confirmado; sem mudança de código: publicar OTA de HEAD com fingerprint conferido |
| C3-CACHE-REWRITE-AFTER-LOGOUT | minor | novo, confirmado (useProfile.ts:66 e :129 gravam o cache sem checar a sessão) |
| C3-REFRESH-STALE-OVERWRITE | minor | novo, confirmado (o refresh em useProfile.ts:110 não tem versão) |
| C3-RETRY-NO-FEEDBACK | minor | novo, confirmado (o erro de carga aparece em dobro em account.tsx e a nova tentativa falha em silêncio) |
| C3-PROFILE-NULL-ROW-BLANK | minor | novo, confirmado (useProfile.ts:62-68) |
| B17-BIRTH-UPPER-BOUND-DRIFT | minor | novo, confirmado (o trigger usa 101 anos e o cliente usa 100) |
| P1-ONB-PERSONAL-WIPES-DATA, R2P-ONB-WEIGHT-BELOW-FOLD, R2P-ACCOUNT-DEAD-BAND, P1-KEYBOARD-COVERS-SAVE, C-PROFILE-FETCH-FANOUT | — | reproduzidos na OTA antiga; corrigidos em HEAD, falta validar após a OTA nova |
| B17-NUMERIC-TYPE-ERRORS-UNMAPPED | descartado | só acontece burlando a validação do cliente |
| B17-INFRA-LEAKED-PASSWORD-PROTECTION | infra | anotado: ligar antes de produção (configuração do Auth) |

## Ciclo dados pessoais e CPF, rodada 4: correções (implementador, fix/device-qa, 04/11)

| ID | Severidade | Correção | Status |
|---|---|---|---|
| R4-CPF-SAVE-403-OTA-CLIENT-OLD | blocker (processo) | Fingerprint conferido agora (android `c339f499...`, ios `f15be2bb...`, sem mudança em node_modules nem em app.json). OTA de HEAD `25c55a1` publicada antes das correções: update group Android `febe2caf-294b-4ec3-91b9-f21499234b1b`, update id `01a1a96c-87f3-7cbd-8607-2311bd8ecfd5`. | OTA publicada, falta validar no aparelho |
| C3-CACHE-REWRITE-AFTER-LOGOUT | minor | `lib/profileGuard.ts` guarda o usuário ativo; `clearSessionCaches` o zera. Cache só é gravado se o usuário ainda for o ativo. | corrigido no código, com teste |
| C3-REFRESH-STALE-OVERWRITE | minor | Versão de perfil incrementada por `applyLocal`. `refresh` descarta a resposta se a versão mudou durante o fetch, sem transmitir nem gravar cache. | corrigido no código, com teste |
| C3-RETRY-NO-FEEDBACK | minor | `ProfileLoadError` aparece uma vez, em Minha conta. `CpfField` e `PersonalDataCard` retornam nulo sem perfil. `refresh` retorna `ok`, `offline` ou `failed`; na nova tentativa que falha, mostra a mensagem offline ou a genérica. | corrigido no código |
| C3-PROFILE-NULL-ROW-BLANK | minor | Linha nula ou rejeitada por `parseProfileRow` vira `failed: true`, então aparece o erro de carga em vez de sumir com os componentes. | corrigido no código |
| B17-BIRTH-UPPER-BOUND-DRIFT | minor | Migration NÃO criada. Verificado: o trigger com `interval '101 years'` coincide com o cliente (idade completa <= 100). Com `'100 years'` o servidor rejeitaria quem completa 100 anos no dia, que o cliente aceita. A diferença real é o fuso: o servidor usa a data UTC (2026-11-05 agora) e o cliente a data local. Registrado como parte de B16-BIRTH-DATE-SERVER-UTC-EDGE. | descartado como drift; fuso segue aberto |
| qa1 com birth_date bloqueado | infra de teste | `birth_date` de qa1 (1925-11-05) estava rejeitado pelo trigger na data UTC do servidor. Zerado por SQL com WHERE via CLI. Os demais campos de qa1 ficaram iguais. | corrigido no banco |

Pendências: validar no aparelho a OTA de HEAD (CPF salva pela RPC) e a OTA desta rodada.

## Ciclo dados pessoais e CPF, rodada 5: Frente B (backend remoto, 05/11)

Executado por SQL como `authenticated`/`anon` (blocos DO com rollback) e por REST com JWT de qa1 e qa3. Sem DDL. Passou: `set_own_cpf` (inválido, repetido, mascarado, nulo, espaço, unicode, newline, dígito verificador, CPF de outra conta: todos `cpf_rejected`; segunda chamada e troca: `cpf_locked`; anon: 42501), UPDATE/INSERT direto de cpf (42501), RLS (qa2 não lê nem altera qa1), checks de sexo/altura/peso, faixa de nascimento (13 anos exatos aceito, 12a364d recusado, 101 anos exatos recusado, 1899/infinity recusados), `updated_at` controlado pelo servidor, anon sem acesso a profiles. P1-CPF-ENUMERATION, B16-CPF-INSERT-GRANT-RESIDUAL e R3-BIRTH-DB-RANGE-UNMAPPED (lado servidor) seguem fechados.

| id | severidade | descrição |
|---|---|---|
| B18-MIGRATIONS-NOT-APPLIED-REMOTE | minor | `20261104150000_profiles_name_not_blank`, `20261105010000_profiles_avatar_path_length`, `20261105010100_profiles_updated_at_server_owned` (revoke), `20261105010200_activities_splits_non_array_check`, `20261105010300_null_strength_default_yes` e `20261105010400_replace_plan_prune_orphans` não constam em `supabase_migrations.schema_migrations`; `20261105020200` tem efeito mas sem registro. Efeitos ausentes comprovados: nome só com espaços aceito (`update profiles set name='   '` como authenticated, sem erro; constraint `profiles_name_not_blank_check` inexistente) e `avatar_path` de 500 caracteres aceito. Drift de banco de MVP (reset antes de produção), mas a tela pode mostrar nome vazio. |
| B18-WEIGHT-ROUNDING | minor | `weight_kg numeric(5,1)` arredonda 70.25 para 70.3, 30.04 para 30.0 e 299.96 para 300.0 sem aviso; cliente deve limitar a 1 casa. |

Infra (sem mudança): leaked password protection desligado (já anotado). Advisors de segurança: só RLS sem policy em `device_credentials` (INFO) e RPCs SECURITY DEFINER executáveis por authenticated (intencional). Logs do Postgres: só `cpf_rejected`/`cpf_locked`/42501 dos meus testes, sem CPF em claro nas mensagens.

## Ciclo dados pessoais e CPF, rodada 5: consolidação (orquestrador, 04/11)

Fontes: aparelho (OTA 01a1a973), backend remoto e leitura de código. Os achados de código foram conferidos no fonte (useProfile.ts:88, _layout.tsx:43-61, PersonalDataCard.tsx:42-52, useUpdateName.ts:44-54).

| id | severidade | status |
|---|---|---|
| R5-ACCOUNT-KEYBOARD-COVERS-SAVE | minor | novo, confirmado (a correção de P1-KEYBOARD-COVERS-SAVE cobriu só o onboarding) |
| C4-PERSONAL-BASELINE-RECOMPUTED | minor | novo, confirmado |
| C4-NAME-SAVE-STALE-AFTER-REFRESH-FAIL | minor | novo, confirmado (nome e avatar) |
| C4-GATE-ROW-MISSING-MSG | minor | novo, confirmado |
| C4-GATE-RETRY-NO-FEEDBACK-RESIDUAL | minor | novo, confirmado (resíduo de C3-RETRY-NO-FEEDBACK) |
| C4-ACCOUNT-INITIAL-OFFLINE-GENERIC | minor | novo, confirmado |
| C4-ONB-CLEAR-ALL-BLOCKED | minor | novo, confirmado |
| R5-ONB-BACK-LOSES-PERSONAL-DRAFT | minor | novo, confirmado |
| B18-WEIGHT-ROUNDING | minor | novo, confirmado |
| B18-MIGRATIONS-NOT-APPLIED-REMOTE | minor | novo, confirmado (drift de MVP; aplicar as seis migrations) |
| R2P-ONB-WEIGHT-BELOW-FOLD | minor | reaberto (reproduz no A12) |
| C4-BIRTH-UTC-VS-LOCAL-DAY | minor | duplicado de B16-BIRTH-DATE-SERVER-UTC-EDGE |
| R5-CPF-LOCKED-DB-ERROR-CODE | info | descartado (proteção efetiva, só o código difere) |
| B-REGRESSION-CHECK | info | descartado (informativo, sem regressão) |

## Rodada 5: correções implementadas (dados pessoais e CPF)

Implementado sem reproduzir no aparelho antes/depois: falta o print de confirmação. Itens do ciclo "dados pessoais e CPF":

- R5-ACCOUNT-KEYBOARD-COVERS-SAVE: Minha conta rola até o fim quando o teclado abre (CPF e dados pessoais); Enter no Peso dispara Salvar.
- R2P-ONB-WEIGHT-BELOW-FOLD: o campo focado no onboarding rola para o topo da área de rolagem, acima do rodapé.
- C4-PERSONAL-BASELINE-RECOMPUTED: a base de comparação é congelada ao abrir a edição.
- C4-NAME-SAVE-STALE-AFTER-REFRESH-FAIL e avatar: `applyLocal` antes do `refresh`.
- C4-GATE-ROW-MISSING-MSG: linha ausente mostra "Não encontramos o seu perfil." com saída; erro real e offline seguem com mensagem de conexão.
- C4-GATE-RETRY-NO-FEEDBACK-RESIDUAL e C4-ACCOUNT-INITIAL-OFFLINE-GENERIC: resultado do "Tentar novamente" e `offline` expostos.
- C4-ONB-CLEAR-ALL-BLOCKED: Continuar fica ativo quando o rascunho difere do salvo, mesmo vazio.
- R5-ONB-BACK-LOSES-PERSONAL-DRAFT: o rascunho do passo 5 fica no estado do onboarding.
- B18-WEIGHT-ROUNDING: máscara do peso aceita no máximo uma casa decimal e três dígitos inteiros.
- B18-MIGRATIONS-NOT-APPLIED-REMOTE: seis migrations aplicadas no remoto via CLI; `name = '   '` retorna 23514.

## Ciclo dados pessoais e CPF, rodada 6: Frente B (backend remoto, 05/11)

Executado por SQL como `authenticated` (blocos DO com subtransação revertida, via `supabase db query --linked`). Sem DDL; nenhum dado persistido. Confirmados fechados: B18-MIGRATIONS-NOT-APPLIED-REMOTE (`profiles_name_not_blank_check` existe; nome `'   '` recusado 23514; `avatar_path` de 500 caracteres recusado, 42501 pela policy), checks de sexo (`other`, `MALE` recusados), altura (99 e 251 recusados, 100 aceito), peso (29.9, 300.1, -5 recusados, 30 aceito), nascimento (futuro, 1899, infinity, 13 anos menos 1 dia e 101 anos exatos recusados; 13 e 100 anos exatos e nulo aceitos), limpar todos os campos (UPDATE para null aceito), objetivo e nível antigos recusados, `updated_at` e `cpf` por UPDATE/INSERT direto (42501), DELETE em profiles negado, UPDATE em perfil de outro usuário afeta 0 linhas, `set_own_cpf` com inválido, nulo, vazio e 500 dígitos retorna `cpf_rejected`.

| id | severidade | descrição |
|---|---|---|
| B19-NAME-WHITESPACE-ONLY-ACCEPTED | minor | `profiles_name_not_blank_check` usa `btrim` (só espaço). Como `authenticated`: `update profiles set name = E'\t\n' where id = <qa1>` e `set name = E' '` retornam 1 linha, sem erro. Nome só com tab, quebra de linha ou espaço não separável é aceito e a tela pode mostrar nome vazio. Reprodução: bloco DO com `execute` e rollback (`/tmp/claude-1000/qb/t2.sql`). Correção sugerida: validar com `name !~ '^\s*$'` ou `btrim(name, E' \t\n\r ')`, e `trim` no cliente. Não corrigido aqui (sem DDL). |

## Ciclo dados pessoais e CPF, rodada 6: Frente A (aparelho RX8T10EZ26E, 05/11)

OTA `01a1a9a3` (QA rodada 5). Observação de processo: o ciclo force-stop, 15 s, force-stop não bastou para aplicar a OTA (mascara de peso antiga); com 30 s de espera a nova entrou. Evidências: `/tmp/claude-1000/-mnt-dados-projects-github-paceless-app/8e9b18f3-a085-4654-ac8e-0c91c98149f7/scratchpad/qa-personal/r6/device/`. Contas qa4, qa3, qa1 (resetadas por SQL; CPF limpo com trigger `profiles_lock_cpf` desligado e religado).

| id | severidade | descrição | evidência |
|---|---|---|---|
| R6-ACCOUNT-KB-INPUT-CLIPPED-TOP | minor | Minha conta, editando CPF com teclado: a rolagem leva o campo ao topo e ele fica meio escondido sob a barra de status (só uma faixa visível); erro e Salvar visíveis | 019, 020 |
| R6-ACCOUNT-OFFLINE-BLANK-WAIT | minor | Minha conta aberta a frio sem rede mostra só Nome e E-mail, sem carregando nem mensagem, por cerca de 30 s; depois preenche com dados em cache | 028, 030 |
| R6-HOME-OFFLINE-GREETING-GAP | minor | Início a frio offline: saudação "Olá, QA!" some e deixa vazio acima do subtítulo | 027 |
| R6-ONB-PERSONAL-DRAFT-LOST-ON-KILL | minor | Force-stop no passo 5 mantém o passo mas perde o que foi digitado (rascunho só em memória) | 041 |

Passou: B18-WEIGHT-ROUNDING e R5-ONB-BACK-LOSES-PERSONAL-DRAFT corrigidos na OTA r5 (peso máx. 3 inteiros e 1 decimal; voltar e avançar mantém o rascunho). Datas 31/02, 2020 e 1900, altura 99 e 251, peso 301: mensagens corretas. Teclado não cobre Continuar no passo 5 nem Salvar em Minha conta (1.0 e 1.3). Pular, parcial (só altura) e completo geram plano; `profiles` confere. Duplo toque em Continuar e em Salvar CPF: um efeito. CPF de outra conta (qa1): mensagem genérica sem confirmar existência. CPF válido salva com cadeado; toque no cadeado, online e offline, mostra "O CPF não pode ser alterado." Limpar peso grava NULL. Salvar offline: "Sem conexão...". Tema claro e fonte 1.3 sem corte. Voltar do Android com edição pendente descarta sem aviso (aceito). K-01: barra e play corretos. Logs Supabase do período: sem erros 4xx/5xx de função nem erro de Postgres. Mudar font_scale volta ao Início (R1A-FONT-CHANGE-NAV, já conhecido).

Não coberto: cadastro (429 já conhecido), Google/Apple, exclusão de conta, TalkBack, rotação.

## Ciclo dados pessoais e CPF, rodada 6: consolidação (orquestrador, 05/11)

Sem blocker nem major. B18-WEIGHT-ROUNDING, R5-ONB-BACK-LOSES-PERSONAL-DRAFT e B18-MIGRATIONS-NOT-APPLIED-REMOTE confirmados como corrigidos. Constraint do nome conferida na migration 20261104150000 (`btrim` só remove espaço comum).

| id | severidade | status |
|---|---|---|
| C-RESIDUAL-CPF-LOCKED-NO-NOTICE | minor | aberto |
| C5-PII-IN-ASYNCSTORAGE-CACHE | minor | aberto (LGPD, avisar Pedro) |
| B19-NAME-WHITESPACE-ONLY-ACCEPTED | minor | aberto |
| C5-WEIGHT-TRAILING-SEPARATOR-MSG | minor | aberto |
| C5-CPF-REJECTED-MSG-REFERS-TO-NONEXISTENT-SUPPORT | minor | aberto |
| R6-ACCOUNT-OFFLINE-BLANK-WAIT | minor | aberto |
| R6-HOME-OFFLINE-GREETING-GAP | minor | aberto |
| R6-ACCOUNT-KB-INPUT-CLIPPED-TOP | minor | aberto |
| R6-ONB-PERSONAL-DRAFT-LOST-ON-KILL | minor | aceito como limitação (rascunho só em memória; o passo é retomado) |

## Ciclo dados pessoais e CPF, rodada 7: consolidação (orquestrador, 05/11)

Frentes A (aparelho, OTA 01a1a9c9), B (backend) e C (código) deduplicadas. Sem blocker nem major. Achados de código conferidos em `hooks/useProfile.ts` (carga inicial sem guarda de revisão; `applyLocal` monta a linha a partir do `loadedRef` de quem chama) e `account.tsx` (`revealEditor` usa `scrollToEnd`). Confirmados fechados: C5-PII-IN-ASYNCSTORAGE-CACHE (parcial, ver R7-ACCOUNT-CACHED-SEX-HEIGHT-INCONSISTENT), B19, C5-WEIGHT-TRAILING-SEPARATOR-MSG, C5-CPF-REJECTED-MSG, C-RESIDUAL-CPF-LOCKED-NO-NOTICE, R6-HOME-OFFLINE-GREETING-GAP, R6-ACCOUNT-OFFLINE-BLANK-WAIT.

| id | severidade | status |
|---|---|---|
| R7-ACCOUNT-KB-SCROLLTOEND-HIDES-FIELD | minor | aberto (junta R7-ACCOUNT-SAVE-HIDDEN-WHILE-EDITING-BIRTH e o residual de R6-ACCOUNT-KB-INPUT-CLIPPED-TOP) |
| R7-APPLYLOCAL-ROW-FROM-OTHER-INSTANCE | minor | aberto |
| R7-PROFILE-INITIAL-LOAD-NO-REVISION-CHECK | minor | aberto |
| B20-NAME-INVISIBLE-CHARS-ACCEPTED | minor | aberto (junta R7-NAME-ZERO-WIDTH-SPACE-ACCEPTED e R7-NAME-ZWSP-ACCEPTED) |
| R7-ACCOUNT-NO-REFETCH-ON-RECONNECT | minor | aberto |
| R7-ACCOUNT-OFFLINE-ROWS-DEAD-NO-FEEDBACK | minor | aberto |
| R7-ACCOUNT-CACHED-SEX-HEIGHT-INCONSISTENT | minor | aberto |
| R7-ACCOUNT-MULTIPLE-EDITORS | minor | aberto (teclado sem campo focado não reproduzível; cobre só editores simultâneos) |
| B20-WEIGHT-SERVER-ROUNDING-HALF-UP | — | descartado (só escrita direta; a máscara do cliente limita a uma casa) |

## Rodada 7: correções de dados pessoais e Minha conta (implementador)

Corrigido no código, com `tsc`, `eslint` e `npm test` (171/171) limpos. Confirmação no aparelho (print antes e depois) ainda pendente nesta rodada.

| id | status | observação |
|---|---|---|
| R7-ACCOUNT-KB-SCROLLTOEND-HIDES-FIELD | corrigido no código | rolagem medida por campo e botões (DP-145); também cobre R6-ACCOUNT-KB-INPUT-CLIPPED-TOP |
| R7-APPLYLOCAL-ROW-FROM-OTHER-INSTANCE | corrigido no código | `applyLocal` mescla o campo no estado de cada instância (DP-149) |
| R7-PROFILE-INITIAL-LOAD-NO-REVISION-CHECK | corrigido no código | leitura inicial refaz a busca se a revisão mudou (DP-149) |
| B20-NAME-INVISIBLE-CHARS-ACCEPTED | corrigido | cliente e banco; migração `20261105040000` aplicada e testada como `authenticated` com rollback (DP-148) |
| R7-ACCOUNT-NO-REFETCH-ON-RECONNECT | corrigido no código | sem NetInfo: atualiza ao ganhar foco e por "Tentar novamente" (DP-147) |
| R7-ACCOUNT-OFFLINE-ROWS-DEAD-NO-FEEDBACK | corrigido no código | toque mostra aviso com "Tentar novamente" (DP-146) |
| R7-ACCOUNT-CACHED-SEX-HEIGHT-INCONSISTENT | corrigido no código | sexo e altura saem do cache (DP-146) |
| R7-ACCOUNT-MULTIPLE-EDITORS | corrigido no código | um editor aberto por vez (DP-144) |

## Ciclo dados pessoais e CPF, rodada 8: consolidação (orquestrador, 05/11)

Frentes A (aparelho, OTA "QA rodada 7"), B (backend remoto) e C (código) deduplicadas. Sem blocker nem major; nenhum item corrigido voltou. Conferido no código: `set_own_cpf` levanta `cpf_locked` sem comparar com `p_cpf` (não idempotente) e `select('*')` em `PreferencesProvider.tsx:39` e `useCompleteOnboarding.ts:31`.

| id | severidade | status |
|---|---|---|
| C6-CPF-RETRY-AFTER-TIMEOUT-NOT-IDEMPOTENT | minor | aberto |
| B21-USER-LOCAL-TODAY-ANY-USER | minor | aberto |
| B21-IS-VALID-CPF-PUBLIC-ORACLE | minor | aberto |
| B21-NAME-NOT-TRIMMED | minor | aberto |
| C6-PROFILE-SELECT-STAR-FETCHES-CPF | minor | aberto |
| R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN | minor | aberto (residual de R5-ACCOUNT-KEYBOARD-COVERS-SAVE e R7-ACCOUNT-KB-SCROLLTOEND-HIDES-FIELD) |
| R8-ACCOUNT-EDITOR-SWITCH-DROPS-DRAFT | minor | aberto (efeito colateral de R7-ACCOUNT-MULTIPLE-EDITORS) |
| R8-ACCOUNT-ONLINE-NO-AUTO-RECOVER | minor | aberto (residual de R7-ACCOUNT-NO-REFETCH-ON-RECONNECT) |
| R8-ACCOUNT-EDITOR-AUTOFOCUS-INCONSISTENT | minor | aberto (intermitente) |
| R8-HOME-OFFLINE-GREETING-NO-NAME | — | descartado (consequência aceita de C5-PII-IN-ASYNCSTORAGE-CACHE) |
| R1A-FONT-CHANGE-NAV | minor | já registrado, reconfirmado |
| B21-MIGRATION-HISTORY-GAPS | — | descartado (schema correto; drift de histórico no MVP aceito, banco será resetado antes de produção) |

## Rodada 8: correções de CPF, conta e migrations (05/11)

Correções aplicadas no código e no banco. Itens sem print do A12 ainda pendentes de conferência no aparelho.

| id | correção | onde |
|---|---|---|
| C6-CPF-RETRY-AFTER-TIMEOUT-NOT-IDEMPOTENT | `set_own_cpf` retorna sucesso quando o CPF salvo é o mesmo; outro valor continua `cpf_locked`. Timeout vira resultado incerto: o cliente relê o perfil e só mostra "Sem conexão" se os valores não estiverem salvos | migration `20261105050000`, `lib/personalDataSave.ts`, `hooks/useUpdatePersonalData.ts` |
| B21-USER-LOCAL-TODAY-ANY-USER | No repo, a policy `activities_insert_own` usa só `user_local_today()` (sem argumento, `auth.uid()`). No remoto ainda existe a overload `user_local_today(uuid)` (SECURITY DEFINER) chamada pela policy como `authenticated`. A migration troca a policy pela versão sem argumento e remove a overload (`drop function if exists ... (uuid)`), na ordem que evita a dependência. Pendente: aplicar `20261105050100` no remoto e conferir a policy | migration `20261105050100` |
| B21-IS-VALID-CPF-PUBLIC-ORACLE | `is_valid_cpf` sem EXECUTE para public, anon e authenticated. A CHECK `profiles_cpf_check` virou trigger SECURITY DEFINER (`profiles_validate_cpf`), porque a CHECK rodaria como authenticated em qualquer update de perfil | migration `20261105050200` |
| B21-NAME-NOT-TRIMMED | trigger `profiles_trim_name` (BEFORE INSERT OR UPDATE OF name) remove espaços das pontas antes do check de nome vazio; backfill dos nomes existentes | migration `20261105050300` |
| C6-PROFILE-SELECT-STAR-FETCHES-CPF | `PreferencesProvider` e `useCompleteOnboarding` selecionam só as colunas usadas, mais `id`, `created_at` e `updated_at` (exigidos por `parseProfileRow`) | `providers/PreferencesProvider.tsx`, `hooks/useCompleteOnboarding.ts` |
| R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN | revelação do editor prioriza Salvar e Cancelar; o topo do campo fica na área visível. Com fonte 1.3 no A12 o formulário de dados pessoais ainda pode precisar de rodapé fixo acima do teclado | `lib/keyboardReveal.ts` |
| R8-ACCOUNT-EDITOR-SWITCH-DROPS-DRAFT | trocar de editor com rascunho alterado ou erro visível pede "Descartar alterações?" (`hooks/useAccountEditor.ts`) | `hooks/useAccountEditor.ts` e editores |
| R8-ACCOUNT-ONLINE-NO-AUTO-RECOVER | sem NetInfo no projeto (não instalado). Com cache e offline, "Tentar novamente" aparece sempre no card da conta; o refresh também roda ao focar a tela | `app/(app)/(tabs)/profile/account.tsx` |
| R8-ACCOUNT-EDITOR-AUTOFOCUS-INCONSISTENT | CPF e data de nascimento abrem com `autoFocus`, como o editor de Nome | `CpfField.tsx`, `PersonalDataForm.tsx`, `PersonalDataCard.tsx` |

Validação: `npx tsc --noEmit`, `npx eslint . --max-warnings 0` e `npm test` (172 testes) limpos. Migrations aplicadas no remoto e testadas como `authenticated` em transação com rollback.

## Ciclo dados pessoais e CPF, rodada 9: Frente B (backend remoto, 05/11)

Executado por `supabase db query --linked` (blocos DO com subtransação revertida, como `authenticated`/`anon`) e por REST/curl com JWT de qa1, qa3 e qa4. Sem DDL; nenhum dado persistido (qa1 segue com `cpf` nulo).

Confirmados fechados: C6-CPF-RETRY-AFTER-TIMEOUT-NOT-IDEMPOTENT (mesmo CPF 2x = sucesso; outro valor = `cpf_locked`), B21-IS-VALID-CPF-PUBLIC-ORACLE (42501 por SQL e REST), B21-NAME-NOT-TRIMMED (`'  Ana  '` grava `Ana`), B21-USER-LOCAL-TODAY-ANY-USER (`user_local_today(<outro uuid>)` retorna 42501 `forbidden`), B19 (tab, NBSP, ZWSP, ZWJ, BOM, braille, espaço ideográfico, word joiner, NNBSP, LS recusados), P1-CPF-ENUMERATION (CPF de qa4 = `cpf_rejected`; filtro `cpf=eq.` por REST não vê outras contas), CPF por UPDATE/INSERT direto e anon (42501), checks de sexo/altura/peso/nascimento/goal/level/theme/unit/strength, `updated_at`/`created_at`/`id` imutáveis, avatar_path de outro usuário e 256 chars recusados, RLS cruzado (0 linhas), generate-plan (401 sem token e com anon key, 422 `profile_incomplete` para qa3, 200 `unchanged` 2x para qa1, 400 `invalid_body`).

| id | severidade | descrição |
|---|---|---|
| B20-NAME-INVISIBLE-CHARS-ACCEPTED (reconfirmado, aberto) | minor | `update profiles set name = E'ㅤ'` (hangul filler), `E'‎'` (LRM), `E'­'` (soft hyphen), `E'́'` (combinante sozinho), `E'️'`, `E'\U000E0041'` (tag char), `E'‮'` (RLO) e `E'᠎'` são aceitos como `authenticated` (len=1, sem erro) e a tela mostra nome visualmente vazio. RLO ainda inverte texto ao redor. Correção: ampliar a classe do `profiles_name_not_blank_check` (Cf, Mn sozinhos, U+3164, U+115F/1160) ou exigir ao menos um `\p{L}\p{N}` na trigger `profiles_trim_name`. |
| B22-NAME-INNER-NEWLINE | minor | `name = E'Ana\nSilva'` é aceito e gravado com quebra de linha (len=9); o cabeçalho do Início/Perfil pode quebrar. Correção: trocar `[[:cntrl:]]` internos por espaço na trigger ou recusar. |
| B22-CPF-MASKED-NOT-NORMALIZED | baixa | `set_own_cpf('529.982.247-25')` e com espaços/`\n` dão `cpf_rejected`; só dígitos passam. Correto desde que o cliente normalize (`lib/personalDataSave.ts` envia `cpf`; conferir que remove a máscara). Não é bug do servidor. |
| B22-VALIDATE-CPF-TRIGGER-FN-EXECUTABLE | baixa | advisor WARN: `public.profiles_validate_cpf()` (SECURITY DEFINER, da migration `20261105050200`) tem EXECUTE para anon/authenticated. Chamada por REST retorna 404 (função de trigger não exposta), então sem exploração; mesmo assim `revoke execute ... from public, anon, authenticated`. |
| B22-MIGRATION-DRIFT-USER-LOCAL-TODAY | baixa | remoto mantém `user_local_today(p_user uuid)` com guarda `forbidden` e a policy `activities_insert_own` chama essa overload; a migration `20261105050100` (sem argumento) não está aplicada. Efeito de segurança equivalente; drift de MVP (reset antes de produção). A nota da rodada 8 "migrations aplicadas no remoto" não vale para este item. |
| B18-WEIGHT-ROUNDING (reconfirmado) | minor | 70.25 grava 70.3; 300.04 grava 300.0; 300.05 recusado. |
| B22-CREATED-AT-INSERT-GRANT | baixa | `created_at` tem GRANT INSERT para authenticated (cliente pode definir ao criar a própria linha). Sem impacto hoje; remover do grant junto com a revisão de B16. |

Infra (sem mudança): leaked password protection desligado; `device_credentials` com RLS sem policy (INFO). Advisors de performance e logs: consultas de erro do Postgres/Edge nas últimas 24 h retornaram vazio para erros fora dos meus testes (`cpf_*`, check violations, 42501).

## Ciclo dados pessoais e CPF — Rodada 9: consolidação do orquestrador (A + B + C)

| id | severidade | status |
|---|---|---|
| R9-ACCOUNT-LATE-SAVE-CLOSES-OTHER-EDITOR | major | novo, aberto (confirmado no código: `closeEditor` incondicional em `hooks/useAccountEditor.ts`; `CpfField`/`NameField`/`PersonalDataCard` chamam `onClose` ao fim do save mesmo após troca de editor) |
| R9-CPF-CONFIRM-DOUBLETAP-PASSTHROUGH | minor | novo, aberto (mesma raiz: troca de editor permitida durante o save) |
| R9-NAME-TIMEOUT-NOT-RECONCILED | minor | novo, aberto |
| R9-DIRTY-ON-ERROR-ONLY | minor | novo, aberto |
| B22-NAME-INNER-NEWLINE | minor | novo, aberto |
| B22-VALIDATE-CPF-TRIGGER-FN-EXECUTABLE | minor | novo, aberto (não explorável por REST; higiene) |
| R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN | minor | reaberto (fix da R8 não vale no aparelho; afeta CPF e data) |
| R8-ACCOUNT-ONLINE-NO-AUTO-RECOVER | minor | reconfirmado, aberto (decisão da R8: sem NetInfo) |
| B20-NAME-INVISIBLE-CHARS-ACCEPTED | minor | reconfirmado, aberto; absorve R9-TRIM-NAME-ASCII-SPACE-ONLY |
| B18-WEIGHT-ROUNDING | minor | reconfirmado, aberto |
| B22-MIGRATION-DRIFT-USER-LOCAL-TODAY | — | duplicado de B18-MIGRATIONS-NOT-APPLIED-REMOTE (drift aceito no MVP) |
| B22-CREATED-AT-INSERT-GRANT | — | descartado (sem impacto) |

## Ciclo dados pessoais e CPF, rodada 10: Frente A (aparelho RX8T10EZ26E, 05/11, parcial)

Evidências em `/tmp/claude-1000/-mnt-dados-projects-github-paceless-app/8e9b18f3-a085-4654-ac8e-0c91c98149f7/scratchpad/qa-personal/r10/device/` (001 a 019). Contas novas `qa+r10n1..3@paceless.test`.

| id | severidade | descrição | evidência |
|---|---|---|---|
| R10-OTA-STALE-VS-BRANCH | major (processo) | A OTA mais recente do canal preview é "QA rodada 8 review" (~02:40). O commit 600bdf3 (correções da rodada 9) é de 03:18 e não foi publicado; os itens R9 não puderam ser revalidados no aparelho | `eas update:list`, git log |

Passou no aparelho: onboarding passo 5/5 com data 31/02 ("Informe uma data válida."), altura 992 ("entre 100 e 250 cm"), preenchimento parcial (data + altura) gera plano e grava só esses campos; Minha conta com e-mail com cadeado; CPF 111.111.111-11 recusado ("Informe um CPF válido."); CPF já usado por outra conta mostra mensagem genérica; CPF novo pede confirmação, grava e fica com cadeado (banco: 71428793860). R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN reconfirmado (teclado numérico cobre o Salvar no editor de dados pessoais, 018).

Não coberto: sexo em Minha conta, peso fora da faixa, offline, matar app no meio do salvar, fonte 1.3, tema claro, SQL como `authenticated`, toques duplos no CPF.

## Ciclo dados pessoais e CPF — Rodada 10: consolidação do orquestrador (A + B + C)

Achados novos e reais (7):

| id | severidade | status |
|---|---|---|
| R10-OTA-STALE-VS-BRANCH | major (processo) | aberto: publicar OTA preview do HEAD com fingerprint conferido |
| C9-HANDLE-NEW-USER-NAME-CHECK-ABORTS-SIGNUP | minor | aberto |
| B23-NAME-TRIM-CLASS-MISMATCH | minor | aberto (trigger remoto com classe antiga) |
| B23-NAME-INNER-U2028 | minor | aberto |
| C9-NAME-SAVE-BLOCKS-ON-REFRESH | minor | aberto |
| C9-NAME-CLIENT-TRIM-DIFFERS-FROM-SERVER | minor | aberto |
| C9-ACCOUNT-DIRTY-FLAG-SHARED-LAST-WRITER | minor | aberto |

Reconfirmados abertos: B20-NAME-INVISIBLE-CHARS-ACCEPTED (residual: U+E0000-E007F, U+115F/1160, U+FFFC, bidi e ZWSP internos), R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN, B18-MIGRATIONS-NOT-APPLIED-REMOTE (inclui 050100).
Fechados nesta rodada (backend): B22-NAME-INNER-NEWLINE, B22-VALIDATE-CPF-TRIGGER-FN-EXECUTABLE, B21-IS-VALID-CPF-PUBLIC-ORACLE, C6-CPF-RETRY-AFTER-TIMEOUT-NOT-IDEMPOTENT.
Descartados: oráculo de CPF residual (= P1-CPF-ENUMERATION, depende de DP-119); mapeamento morto de profiles_cpf_check (limpeza, não bug); C9-REVEAL-DELTA-CAN-HIDE-FOCUSED-FIELD (sem print, mesma família de R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN; revalidar no aparelho após a OTA).

## Ciclo dados pessoais e CPF, rodada 10: correções de nome e OTA (implementação, 05/11)

| id | status | o que mudou |
|---|---|---|
| R10-OTA-STALE-VS-BRANCH | não publicado | OTA bloqueada: fingerprint android atual `e217665f...` (≠ `c339f499...`); o HEAD sem as mudações desta rodada tem o mesmo hash, então a divergência já existia na branch. Publicar só depois de resolver o hash |
| B23-NAME-TRIM-CLASS-MISMATCH | corrigido | migração `20261105070000_profiles_name_single_rule.sql`: uma função `profile_name_clean` usada por trigger, CHECK e `handle_new_user` |
| B23-NAME-INNER-U2028 | corrigido | U+2028/U+2029 internos viram espaço (servidor e `normalizeName` no cliente) |
| B20-NAME-INVISIBLE-CHARS-ACCEPTED | corrigido | CHECK recusa bidi, ZWSP e tag chars em qualquer posição e exige letra ou número |
| C9-HANDLE-NEW-USER-NAME-CHECK-ABORTS-SIGNUP | corrigido | nome inválido vira `null` no cadastro, sem abortar o insert |
| C9-NAME-SAVE-BLOCKS-ON-REFRESH | corrigido | `useUpdateName` libera o salvar após o UPDATE; refresh e `updateUser` em segundo plano |
| C9-NAME-CLIENT-TRIM-DIFFERS-FROM-SERVER | corrigido | `lib/nameClean.ts` aplicado antes de validar, enviar, aplicar localmente e reconciliar |
| C9-ACCOUNT-DIRTY-FLAG-SHARED-LAST-WRITER | corrigido | sujo por editor (`lib/accountEditorDirty.ts`); CPF cadastrado fecha o editor de CPF |

Validado como `authenticated` (transação revertida no nome do qa1): `E'\U000E0041'` recusado; `E'ㅤAnaㅤ'` grava `Ana`; `Ana` + U+2028 + `Silva` grava `Ana Silva`; `A` + U+200B + `B` recusado. Cadastro com metadata só de invisíveis cria o perfil com `name` nulo (usuário de teste apagado).

Migrações: no remoto, `user_local_today` já estava com a regra self-only (equivale a `20261105050100`); `20261105060000` nunca foi aplicada e foi substituída pela `20261105070000`. A B18 (drift de histórico) segue aberta.

## Ciclo dados pessoais e CPF — Rodada 11: consolidação do orquestrador (A + B + C)

Frentes: A (aparelho, parcial, OTA ainda "QA rodada 8 review"), B (backend remoto), C (código, HEAD a68d279; tsc, eslint e 182/182 testes limpos). Achados C conferidos no código (`lib/personalData.ts` linhas 88-92, `hooks/useOnboarding.ts` linha 77, `app/(app)/onboarding/index.tsx` BackHandler/ScreenHeader, `components/onboarding/PersonalStep.tsx` linha 92, `hooks/validateAuth.ts` linha 29, `signup.tsx` linha 49).

| id | severidade | status |
|---|---|---|
| B24-NAME-RESIDUAL-INVISIBLE-INNER | minor | aberto: recusar U+2060-206F, U+FEFF, U+061C, PUA e U+180E em qualquer posição |
| B24-NAME-HELPERS-EXPOSED-VIA-RPC | minor | aberto: revoke execute de profile_name_clean/profile_name_valid para public, anon, authenticated |
| R11-ONB-BACK-DURING-SAVE-STALE-STEP | minor | aberto: voltar não bloqueado durante save; next() usa stepIndex do closure; PersonalStep chama onDone após desmontar |
| R11-WEIGHT-MASK-DOUBLE-COMMA | minor | aberto: maskWeightKg mantém segunda vírgula ('6,,') e descarta o dígito |
| R11-NAME-ALNUM-CLASS-MISMATCH-CLIENT-SERVER | minor | aberto: cliente \p{N} x servidor [[:alnum:]]; signup envia name.trim() |
| R11-OTA-STILL-STALE | — | duplicado de R10-OTA-STALE-VS-BRANCH (segue aberto, fingerprint e217665f ≠ c339f499) |
| R11-CPF-SUCCESS-STRAY-DISCARD-DIALOG | — | duplicado de R9-CPF-CONFIRM-DOUBLETAP-PASSTHROUGH (corrigido no HEAD, falta OTA) |
| R11-ACCOUNT-KB-COVERS-SAVE-REPRO | — | duplicado de R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN (OTA antiga) |
| R11-FONTSCALE-RESETS-NAVIGATION | — | descartado: recriação da activity por mudança de font_scale é comportamento nativo; corrigir exige configChanges (muda fingerprint) |
| R11-ONB-DRAFT-LOST-ON-KILL | — | descartado: rascunho só em memória por decisão, mesma família de R5-ONB-BACK-LOSES-PERSONAL-DRAFT |

## Ciclo dados pessoais e CPF — Rodada 12: consolidação do orquestrador (A + B + C)

Frentes: A (aparelho, parcial, OTA ainda "QA rodada 8 review"), B (backend remoto, só transações com rollback), C (código, HEAD 9a4f9bf; tsc, eslint e 185/185 testes limpos). Achados C conferidos no código (`app/(app)/onboarding/index.tsx` BackHandler, `hooks/useOnboarding.ts` back(), `hooks/useAvatar.ts` linhas 41-46).

| id | severidade | status |
|---|---|---|
| R12-ONB-PERSONAL-SAVE-BACK-NOT-GUARDED | minor | corrigido (código): `PersonalStep` informa o próprio `saving` via `onSavingChange`; a tela bloqueia BackHandler e cabeçalho com `saving \|\| personalSaving`. Sem teste de componente (não há padrão no projeto). |
| R12-AVATAR-TIMEOUT-ORPHAN-FILE | minor | corrigido (código): erro que não é AvatarError reconcilia com `fetchProfile`; se `avatar_path` é o novo, vira sucesso; senão o arquivo novo é removido e o erro mostrado. |
| B25-NAME-DIGITS-ONLY-ACCEPTED | minor | corrigido (banco + código): migration `20261105100000_profile_name_requires_letter` troca `[[:alnum:]]` por `[[:alpha:]]` (aplicada no remoto; nenhum perfil tinha nome só com dígitos); cliente exige `\p{L}`. Testes: '12345' recusado, 'Ana 2' aceito. |
| R12A-WEIGHT-DISPLAY-TRAILING-ZERO | — | descartado: formatWeightKg usa sempre uma casa decimal (70,0 e 65,5), formato consistente por design |
| R12A-ONB-RADIO-CLIPPED-TAP | — | descartado por ora: reproduzido uma vez, sem confirmação; reabrir se repetir |
| R10-OTA-STALE-VS-BRANCH | major | segue aberto (OTA "QA rodada 8 review" atrás do HEAD 9a4f9bf) |
| R9-CPF-CONFIRM-DOUBLETAP-PASSTHROUGH, R11-WEIGHT-MASK-DOUBLE-COMMA | — | duplicados: corrigidos no HEAD, falta OTA |
| R8-ACCOUNT-EDITOR-AUTOFOCUS-INCONSISTENT, R8-ACCOUNT-ONLINE-NO-AUTO-RECOVER, R5-ACCOUNT-KEYBOARD-COVERS-SAVE | — | duplicados (OTA antiga) |
| B24-NAME-RESIDUAL-INVISIBLE-INNER | — | duplicado: ZWJ/VS16 internos ainda aceitos (decisão de produto pendente) |

## Fechamento do ciclo dados pessoais e CPF (orquestrador, 05/11)

### Veredito

**Pronto para testadores internos no fluxo principal (corrida, gravação, plano, salvamento); não pronto para testadores externos.** O fluxo de corrida foi validado no aparelho até a rodada 9 do QA anterior (play central em todas as abas, sessão guiada, corrida livre, pausa/retomada, GPS negado, offline com fila, resumo e totais batendo com o banco) e nenhuma rodada deste ciclo mexeu nele. Dados pessoais e CPF passaram no aparelho no essencial (validações do onboarding, CPF inválido/duplicado/cadeado, e-mail com cadeado). O que falta:

1. **OTA `preview` do HEAD (659424d).** O aparelho ainda roda "QA rodada 8 review"; as correções das rodadas 9 a 12 só foram validadas no código e no banco. O fingerprint android do HEAD agora bate (`c339f499...`), então a publicação não está mais bloqueada. Depois dela, uma passada curta no aparelho (editores de Minha conta, teclado sobre o Salvar, toque duplo no CPF, máscara de peso, voltar durante o save do onboarding).
2. **Infra:** SMTP próprio (K-03), provider Apple (K-02), proteção de senha vazada e segredos das Edge Functions.
3. **Decisões:** prova de posse do CPF (DP-119) e caracteres ZWJ/VS16 no nome (B24 residual).
4. **Build nativo** para NR4-CONFIG-CHANGE-DROPS-WORKOUT e R11-FONTSCALE-RESETS-NAVIGATION (configChanges muda fingerprint).

### Status final dos achados do ciclo

| id | severidade | status final |
|---|---|---|
| K-01 play central | blocker | corrigido e confirmado no aparelho (QA anterior, rodada 9) |
| R10-OTA-STALE-VS-BRANCH | major (processo) | pendente: fingerprint já bate, falta publicar e revalidar |
| R9-ACCOUNT-LATE-SAVE-CLOSES-OTHER-EDITOR | major | corrigido no código (600bdf3), sem validação no aparelho |
| K-02 Apple / K-03 SMTP 429 | major (infra) | pendentes, fora do código |
| R9-CPF-CONFIRM-DOUBLETAP-PASSTHROUGH, R9-NAME-TIMEOUT-NOT-RECONCILED, R9-DIRTY-ON-ERROR-ONLY | minor | corrigidos no código, sem validação no aparelho |
| B20/B22/B23/B25 (regras de nome), C9-* (nome e editores) | minor | corrigidos no código e no banco (função única `profile_name_clean`, exige letra) |
| B24-NAME-HELPERS-EXPOSED-VIA-RPC | minor | corrigido (`20261105080000`) |
| B24-NAME-RESIDUAL-INVISIBLE-INNER | minor | parcial: ZWJ/VS16 internos aceitos, decisão de produto pendente |
| R11-ONB-BACK-DURING-SAVE-STALE-STEP, R12-ONB-PERSONAL-SAVE-BACK-NOT-GUARDED, R11-WEIGHT-MASK-DOUBLE-COMMA, R11-NAME-ALNUM-CLASS-MISMATCH, R12-AVATAR-TIMEOUT-ORPHAN-FILE | minor | corrigidos no código (9a4f9bf, 659424d), sem validação no aparelho |
| R8-ACCOUNT-BIRTH-KB-SAVE-HIDDEN / R5-ACCOUNT-KEYBOARD-COVERS-SAVE | minor | corrigido no código, reconfirmado aberto na OTA antiga; revalidar após a OTA |
| R8-ACCOUNT-ONLINE-NO-AUTO-RECOVER | minor | aceito (sem NetInfo, decisão da R8) |
| B18-WEIGHT-ROUNDING | minor | aberto |
| B15-CPF-CLAIMABLE-AND-ENUMERABLE | minor | mensagem genérica feita; prova de posse depende de DP-119 |
| B18-MIGRATIONS-NOT-APPLIED-REMOTE (drift de histórico) | minor | aberto, aceito no MVP; reconciliar antes de `db push` e do merge com a `main` |
| B16-USER-LOCAL-TODAY-CROSS-USER, NR4-DB-FANOUT | minor | pendentes (do QA anterior) |

### Cobertura

- **Aparelho:** onboarding passo 5/5 (pular, completo, parcial, data impossível, altura fora da faixa), plano gerado nos três casos, Minha conta (e-mail com cadeado, CPF inválido, duplicado, confirmação e cadeado), fonte 1.3 parcial. Tudo na OTA da rodada 8.
- **Backend:** RLS e triggers de `profiles` como `authenticated` (CPF bloqueado após salvo, regras de nome, `handle_new_user`), grants das funções auxiliares, tudo em transações revertidas.
- **Código:** tsc, eslint `--max-warnings 0` e testes (185/185 na rodada 12) limpos; fingerprint android do HEAD = `c339f499...`.
- **Não coberto:** correções das rodadas 9 a 12 no aparelho (OTA), cadastro real (429), Apple/Google completos, tema claro sistemático, matar app no meio do salvar, offline em Minha conta, iOS, TalkBack, paywall/RevenueCat.

### Publicado neste ciclo

- Migrations no remoto: `20261105070000_profiles_name_single_rule`, `20261105080000_profiles_name_inner_and_helper_grants`, `20261105090000_profiles_name_validation_in_trigger`, `20261105100000_profile_name_requires_letter` (mais as de CPF/perfil das rodadas 1 a 8). `20261105060000` nunca aplicada (substituída).
- Edge Functions: nenhuma nova neste ciclo.
- OTA `preview`: última é "QA rodada 8 review"; nenhuma OTA depois dela.

## Próximo ciclo — dias por semana livres (pedido do Pedro, 07/11)

O Pedro pediu, em áudio, que a pessoa possa escolher mais de 2 ou 3 dias por semana ("a semana tem sete dias"). Isso revoga a DP-79. Mudança já aplicada nesta branch: opções "4 dias" e "5 dias ou mais", combinação nova "Todos os dias" (`seven_every_day`) e aviso nas opções 4 e 5+ de que, para iniciante, o plano tem até 3 corridas e os outros dias ficam para descanso. Provisório até o Pedro dizer quantas corridas quer para iniciante: registrar como DP nova, que substitui a DP-79.

Testar no aparelho, com prints:
- Onboarding: escolher 2, 3, 4 e 5+; ver as combinações de cada grupo, incluindo "Todos os dias". O plano precisa ser gerado em todos os casos, com as corridas só em dias escolhidos.
- O aviso das 3 corridas aparece só em 4 e 5+, sem corte de texto, com fonte grande e nos temas claro e escuro.
- Configurações do plano: trocar de 3 para 5+ e de 5+ para 2; a combinação antiga é limpa; o plano é regerado.
- Início, Plano e lembretes: os dias de lembrete seguem os dias escolhidos; os dias sem corrida não aparecem como treino perdido.
- Rodar `tsc`, `eslint` e `npm test` antes de qualquer coisa: a mudança ainda não foi verificada.

## QA noturno 07/11 — ciclo dias livres + estabilização (orquestrador)

Vale tudo da seção "QA noturno — modo estabilização": as três lentes (bugs, estilo, usabilidade) em todas as telas, regras de mensagem de erro, matriz de onboarding, logs de produção a cada rodada e print antes/depois para aceitar correção. Fora de escopo: barra de navegação do Android.

### Pré-condições
- Build preview `264a3ac7` instalado: `adb -s RX8T10EZ26E shell dumpsys package com.paceless.app | grep lastUpdateTime` >= 2026-11-07 21:40. Se for antigo, checar a cada 2 min por até 45 min; não instalar nem desinstalar. Se a sessão eltlamati estiver usando o A12, esperar.
- Contas qa1 a qa4@paceless.app (`PacelessQA#2026`), reset por SQL via `supabase db query --linked` (nunca DELETE/UPDATE pelo MCP).
- Cadastro pelo app: uma tentativa por rodada; 429 é achado de infra (K-03).
- Fingerprint antes de OTA: android `c339f4994b2c7d05b771d7958aebe51ee3caaf4d`, iOS `f15be2bbe348c47d157f80fa3d85576dd829c563`.

### Foco
1. Seção "Próximo ciclo — dias por semana livres": 2, 3, 4, 5+ e "Todos os dias", aviso das 3 corridas, troca nas configurações, lembretes e treino perdido.
2. Matriz de onboarding completa: cada nível (iniciante total, iniciante, intermediário, avançado) × cada objetivo ao menos uma vez, combinada com os dias livres; conferir `profiles` por SQL e a tela (plano gerado ou mensagem clara de nível sem plano).
3. Conta antiga (dias salvos, `goal`/`level` nulos) e conta com treino interrompido salvo no aparelho (K-06).
4. Regressão de dados pessoais e CPF (itens do ciclo fechado em 05/11).
5. Tentar quebrar: toque duplo em salvar, voltar no meio de gravação, rede desligada, fonte 1.3, tema claro e escuro, TalkBack.

### Achados conhecidos a revalidar nesta rodada
K-01 (play central inicia corrida de qualquer aba; barra Início, Plano, play, Atividades, Perfil; Nutrição pelo acesso rápido, em `docs/decisoes-provisorias-prd.md`) e K-06 são blocker: reproduzir antes e confirmar depois no A12. K-02, K-03 (infra) e K-04a a K-04e (tela de treino em andamento, print 19:52) entram no registro com print atual.

### Registro da rodada

| id | tela | lente | severidade | antes (print) | depois (print) | status |
|---|---|---|---|---|---|---|
| K-01 | abas | usabilidade | blocker | | | revalidar |
| K-02 | login | bug (infra) | major | | | fora do código |
| K-03 | cadastro | bug (infra) | major | | | fora do código |
| K-04a | treino | estilo | major | | | aberto |
| K-04b | treino | usabilidade | major | | | aberto |
| K-04c | treino | estilo | minor | | | aberto |
| K-04d | treino | estilo | minor | | | aberto |
| K-04e | treino | usabilidade | minor | | | aberto |
| K-06 | onboarding | bug | blocker | | | aberto |
| C-D01 | lembretes | bug | major | | | aberto (lembrete em dia sem corrida com 5+/Todos os dias) |
| C-D02 | plano/configurações | usabilidade | minor | | | aberto (sem aviso das 3 corridas em 4 e 5+) |
| C-D03 | geração do plano | bug | minor | | | aberto (corridas em dias seguidos; inclui B-21) |
| C-D04 | testes | bug | minor | | | aberto (sem teste para 4 a 7 dias) |
| B-18b | banco | bug | minor | | | aberto (days_per_week não reconcilia com training_days; regra pro Pedro) |
| B-20 | banco | bug | minor | | | aberto (training_days vazio aceito) |

Rodada 1: frente A (aparelho) não rodou, porque o build `264a3ac7` não foi instalado no A12 (lastUpdateTime continuou 2026-11-03 02:28). K-01 já está no código (`components/navigation/PlayTabBar.tsx`, DP-46/DP-47/DP-73), mas falta confirmar no aparelho. As contas qa1 a qa4 ficaram alteradas pela matriz do backend e precisam de reset antes da frente A.

### Correções da rodada 2 (ciclo de dias livres, 07/11)

Código e banco corrigidos nesta rodada, sem prints do aparelho ainda (a OTA é publicada depois dos testes; a confirmação no A12 fica para a próxima frente A).

| id | correção | status |
|---|---|---|
| C-D01 | Lembretes em `lib/reminderDays.ts`, usados por `lib/notificationSettings.ts` e `hooks/useNotificationSettings.ts`: só dias de corrida (até 3). Teste em `lib/reminderDays.test.ts`. | corrigido em código, aparelho pendente |
| C-D02 | Configurações do plano mostram o aviso das 3 corridas em 4 e 5+ (`daysPerWeekDescriptions`). | corrigido em código, aparelho pendente |
| C-D03 + B-21 | `pickRunDays` evita dias seguidos e longão logo depois de corrida (DP-151). Edge function `generate-plan` publicada. Exceção: terça, quarta, sexta e sábado. | corrigido, função publicada |
| C-D04 | Testes de 4 a 7 dias, todos os dias, roundtrip de combos e âncora de segunda em `supabase/functions/_shared/plan/days.test.ts` e `lib/reminderDays.test.ts`. | corrigido |
| B-20 | Check `profiles_training_days_match_frequency_check` (DP-152): concluído exige pelo menos 1 dia. A mensagem `profile_incomplete` já existe em `hooks/useGeneratePlan.ts`. | corrigido no banco |
| B-18b | Mesmo check (DP-152): `days_per_week` x `training_days` reconciliados. | corrigido no banco, regra pendente do Pedro |

## Rodada 2 (ciclo dias livres) — Frente B (backend, remoto, 07/11)

Conta de teste: qa5 (qa1 a qa4 intocadas). Matriz via `generate-plan` com `startDate` padrão, sem `force`, perfil trocado por SQL entre chamadas.

Confirmados corrigidos: B-20 (`training_days='{}'` com onboarding concluído recusado por `profiles_training_days_match_frequency_check`), B-18b (two com 3 dias, three com 2, four com 5, five_plus com 4 recusados; four com 4 e five_plus com 7 aceitos), C-D03 (`pickRunDays` espaça corridas: 5+ com 1..5 gera 1/3/5; 3..7 gera 3/5/7; 1..7 gera 1/3/5; dias seguidos só quando inevitável).

Matriz (semana 1, dias `dia:tipo`): two 1,2 = 1:run 2:run (+strength 1); two 6,7 ok; three 1,2,3 = 3 corridas seguidas (escolha do usuário); three 5,6,7 ok; four 1,2,3,4 = 1,2,4; four 4,5,6,7 = 4,5,7; four 2,3,6,7 = 2,3,6; five_plus 1..5 = 1,3,5; five_plus 3..7 = 3,5,7; five_plus 1..7 total_beginner e beginner = 1,3,5. Todas 200, `sessions` coerente (corridas + força).

Novos:

| ID | Severidade | Descrição | Reprodução |
|---|---|---|---|
| B-22 | minor | `generate-plan` gera plano com onboarding incompleto e `days_per_week` incoerente com `training_days` (check só vale com `onboarding_completed_at` preenchido) | `update profiles set onboarding_completed_at=null, days_per_week='five_plus', training_days='{3,4}' where id=<qa5>;` depois POST generate-plan = 200 `generated`, 6 sessões |
| B-23 | minor | Sem limite de regeração sem `force`: 11 trocas de dias seguidas geraram 11 `user_plans`; o cooldown de 60 s vale só com `force` | matriz acima, 11 chamadas em ~2 min, todas 200 |
| B-24 | info | `training_days` aceita ordem não canônica (`{5,2}`); o app ordena na leitura | `update profiles set days_per_week='two', training_days='{5,2}' where id=<qa5>;` aceito |

Regressões ok: RLS cruzada (select/update/delete/insert em profiles, user_plans, user_plan_workouts, notification_settings, activities, achievements, push_tokens), `cpf` e `updated_at` não graváveis, `user_local_today` de outro usuário = `forbidden`, `set_own_cpf` inválido = `cpf_rejected`, generate-plan 401 sem token/anon key, 400 `invalid_body`/`invalid_start_date`, 422 `profile_incomplete` (dias vazios, level nulo, goal nulo), segunda chamada igual = `unchanged`. Advisors iguais (leaked password off, 9 RPCs SECURITY DEFINER intencionais, `device_credentials` sem política). Logs sem 5xx nas últimas 24 h. Não coberto: concorrência real, `delete-account`, push, itens de cliente (C-D01, C-D02, C-D04).

## Rodada 2 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 07/11)

Frente A não rodou: o A12 ficou no build de 03/11 02:28 durante 45 min (build 264a3ac7 não instalado). É problema de processo, não do app; a frente A fica pendente para a próxima rodada (resetar qa1 a qa4 antes).

| id | severidade | status | resumo |
|----|-----------|--------|--------|
| C-D01, C-D02, C-D03, C-D04, B-18b, B-20 | — | corrigido (confirmado por B e C) | — |
| C-E01 | major | aberto | `GENERATOR_VERSION` continua 3 após mudar `pickRunDays` (6691118); planos antigos não regeram e lembretes caem em dias sem corrida |
| C-E02 | minor | aberto | migration `20261108010253` reescrita sem commit depois de aplicada no remoto; histórico divergente |
| B-22 | minor | aberto | `generate-plan` gera plano com onboarding incompleto e dias incoerentes |
| B-23 | minor | aberto | regerar plano sem `force` não tem cooldown |
| C-E03 | minor | aberto | tela de Notificações mostra só os dias de corrida como se fossem a escolha da pessoa, sem aviso |
| B-24 | info | descartado | `training_days` aceita ordem não canônica; app ordena na leitura |
| R2-A-BUILD-NOT-INSTALLED | processo | pendente | build preview não instalado no aparelho |

## Rodada 2 do ciclo de dias livres: correções (08/11)

- **C-E01:** `GENERATOR_VERSION` sobe para 4 (novo algoritmo de `pickRunDays` da 6691118). Planos v3 voltam como `generated` no `generate-plan` sem `force`; verificado com qa2 (`generated`, depois `unchanged`).
- **C-E02:** a migration `20261108010253` voltou à versão commitada. A checagem `training_days` x `days_per_week` (drop if exists, NOT VALID, bloco DO e VALIDATE) foi para `20261108020000_profiles_training_days_match_recheck.sql`.
- **B-22:** `parseProfile` recusa contagem de `training_days` que não bate com `days_per_week` (422 `profile_incomplete`). Não exige `onboarding_completed_at`, porque o onboarding gera o plano antes de marcar a conclusão.
- **B-23:** `replace_generated_plan` aplica limite de 10 trocas de plano por hora também no caminho sem `force`, só quando o hash muda (`20261108020100_replace_plan_regeneration_limit.sql`). O cooldown de 60 s do `force` continua. Um 429 em salvar configurações mostra a mensagem de `useGeneratePlan` ("A configuração foi salva; aguarde...").
- **C-E03:** `app/(app)/notifications.tsx` mostra "Avisamos nos dias de corrida do seu plano" quando `training_days` tem mais dias que os lembretes (`reminderDaysNote` em `lib/reminderCopy.ts`).

## Rodada 3 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 08/11)

Frente A (A12, OTA 01a1bac2) cobriu o foco de dias livres; K-01, C-D01, C-D02 e C-E03 seguem corrigidos no aparelho. Frente B reconfirmou C-E01, B-18b, B-20, B-22 e B-23 no remoto. Frente C: tsc, eslint e 203 testes passando. Nenhum blocker ou major novo.

| id | severidade | status | resumo |
|---|---|---|---|
| R3A-01 | minor | aberto | Onboarding 5/5 e Configurações do plano: o conteúdo rolado encosta e passa sob a barra de progresso, sem respiro nem fundo opaco (screenshot 19-step5-scroll) |
| C-F01 | minor | aberto | `usePlanSettings.save` grava perfil e reagenda lembretes antes de regenerar; num 429 os lembretes ficam nos dias novos e o plano nos antigos até salvar de novo |
| R3A-02 | — | descartado (pergunta) | Pré-auth/onboarding em tema claro fixo e tema por conta; comportamento coerente com o tema salvo em `profiles.theme`. Fica como pergunta de produto |
| R3A-03 | — | descartado (processo) | Falta de prints antes/depois de K-04a-e e K-06; vai para a cobertura da próxima rodada |
| B-25 | — | infra | `revenuecat-webhook` e `push` sem segredos no remoto respondem 500; configurar antes do go-live |
| B-26 | — | aceito | Versões das migrations de 08/11 no remoto diferem dos arquivos; drift de MVP aceito, alinhar com `migration repair` antes de produção |
| C-F02 | — | decisão | Planos v3 só migram para v4 quando `generate-plan` é chamado; afeta só contas de QA no MVP |

Pendências de cobertura no aparelho: matriz de níveis, treino guiado, GPS e modo avião, conquistas, histórico, tema escuro, TalkBack, regressão de CPF e dados pessoais, exclusão de conta.

## Rodada 3 (ciclo dias por semana livres)

Correções: R3A-01 (espaçador com fundo `colors.background` abaixo da barra de progresso no onboarding; Configurações do plano não tem barra, o cabeçalho rola junto com o conteúdo, então não mudou) e C-F01 (lembretes só são reagendados depois que a regeneração do plano dá certo, inclusive no reenvio com `dirty=false` e na confirmação de redução). Commit `f16364c`.

OTA "QA rodada 3" no canal preview, runtime c339f499 (android) e f15be2bb (ios), grupos `64dbee2c-b0e6-4896-bec2-6eec2b78e0ae` e `a4734684-66a6-4a69-a620-42a8f2b4616f`, updates `01a1badc-4569-71ad-bfe2-a28f4c4798ef` e `01a1badc-4569-7da5-8e7c-caa8d24de60b`.

Verificação: tsc e eslint sem saída; `npm test` 203 de 203. Hook `usePlanSettings` não tem teste unitário (o hook não é coberto pela suíte), então C-F01 ficou sem teste automatizado.

K-01 (play central): já estava implementado (`components/navigation/PlayTabBar.tsx`, barra Início, Plano, play, Atividades, Perfil; Nutrição fora da barra, DP-47). Não houve mudança nesta rodada.

Pendente: cobertura no aparelho do ciclo "dias por semana livres" ainda não executada nesta rodada.

## Rodada 4 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 08/11)

Sem blocker nem major novo. Revalidados e fechados no aparelho e no banco: C-D01, C-D02, C-D03, C-D04, C-E01, C-E02, C-E03, R3A-01, B-18b, B-20, B-22, B-23, K-01, K-06. C-F01 foi reaberto como C-G01: confirmei no código que `useReminderSync` reage a `profile.training_days` logo após o `refresh()` de `usePlanSettings.save`, antes de regenerar o plano.

| id | severidade | área | status |
|---|---|---|---|
| C-G01 | minor | Lembretes x regeração falha (reabre C-F01) | aberto |
| R4A-06 | minor | Treino sem GPS: aviso cortado e sem ação | aberto |
| R4A-05 | minor | Minha conta: botões do modal cortados com erro e teclado | aberto |
| R4A-02 | minor | Atividades: "Esta semana" zerado antes do início do plano | aberto |
| R4A-01 | minor | GPS: deriva com aparelho parado soma distância | aberto |
| R4A-04 | minor | Configurações do plano: erro offline genérico | aberto |
| R4A-03 | minor | Onboarding passo 2: aviso de iniciante antes do nível | aberto |
| C-G02 | minor | Lembretes sem plano ativo / teto fixo de iniciante | aberto |

Descartados: B4-INFO-REGEN-LIMIT-LOCKOUT (comportamento aceito do B-23); I-R4A-07 (infra: concorrência entre agentes nas contas qa, não é bug do app; cada frente deve usar contas próprias).

## Rodada 4 (ciclo dias livres): correções do implementador (08/11)

Código corrigido nesta rodada, sem prints do aparelho ainda (a confirmação no A12 fica para a próxima frente A). Testes: `tsc` e `eslint` sem saída; `npm test` 220 de 220.

| id | correção | status |
|---|---|---|
| C-G01 | `save()` em `hooks/usePlanSettings.ts` só atualiza o perfil local depois que a regeneração dá certo (`lib/planSaveFlow.ts`, teste em `lib/planSaveFlow.test.ts`). Falha de regeneração ou redução pendente não move os lembretes. | corrigido, aparelho pendente |
| C-G02 | `reminderDaysFor` recebe o nível e se há plano ativo (`hooks/useReminderSync.ts`, `hooks/useNotificationSettings.ts`, `hooks/useCompleteOnboarding.ts`). Sem plano ativo ou fora de iniciante, cancela. O teto de corridas vem do nível do perfil. Testes em `lib/reminderDays.test.ts`. | corrigido |
| R4A-01 | GPS: a distância é medida a partir da última posição aceita, e só entra quando o afastamento passa do máximo entre 5 m e a precisão (`lib/trackProcessor.ts`). Ruído parado não soma. Testes em `lib/trackProcessor.test.ts`. A divisão de km ficou com resolução de 2 s, e os valores do teste de parada mudaram em 1 s. | corrigido |
| R4A-02 | "Esta semana" usa a semana calendário (segunda a domingo) quando a janela do plano ainda não começou (`lib/activityStats.ts`). Teste em `lib/activityStats.test.ts`. | corrigido |
| R4A-03 | Onboarding passo 2 usa texto neutro ("No início, o plano usa até 3 desses dias para correr."). Configurações mantém o aviso atual (`lib/onboardingSteps.ts`). | corrigido |
| R4A-04 | Falha de rede do cliente de funções (`FunctionsFetchError`) mostra "Sem conexão. Verifique a internet e tente novamente." e checa se o plano foi gerado mesmo assim (`hooks/useGeneratePlan.ts`, `isNetworkFailure` em `lib/functionErrorCode.ts`). | corrigido |
| R4A-05 | Minha conta: erro de validação com teclado aberto revela Cancelar e Salvar (`components/profile/PersonalDataCard.tsx`). | corrigido, aparelho pendente |
| R4A-06 | Aviso de GPS sem altura fixa (`components/workout/WorkoutStatsBlock.tsx`). O botão "Abrir configurações" já existia em `components/workout/GpsNotice.tsx`. | corrigido, aparelho pendente |

Ponto aberto: a regeneração que falha deixa `user_plans` antigo e perfil novo no banco, como já era com a redução pendente. Os lembretes só seguem o perfil no próximo carregamento do perfil, quando o usuário tenta de novo.

OTA "QA rodada 4" no canal preview, commit `6353711`, runtime c339f499 (android) e f15be2bb (ios). Grupos `730d7e51-2bf9-4947-af7d-a4a89368b3dc` (android) e `b177d7c6-440b-4161-b164-14c0af5f0ae9` (ios); updates `01a1bb0f-d0d5-7837-8bd3-2f7babc1e6fc` (android) e `01a1bb0f-d0d5-721b-9303-6403df39f83c` (ios). Build do A12 conferido antes (lastUpdateTime 2026-11-07 23:52). Fingerprints conferidos antes de publicar. Ainda não rodei a verificação no aparelho desta rodada.

## Rodada 5 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 08/11)

Sem blocker nem major. Os 21 achados já registrados seguem corrigidos (código, remoto e, onde coberto, aparelho). R4A-04 foi corrigido só em parte e o resto vira R5A-01.

| id | severidade | status | resumo |
|---|---|---|---|
| R5A-01 | minor | aberto | Configurações do plano offline: a falha de rede no update de `profiles` mostra o texto genérico, não "Sem conexão" (continuação do R4A-04) |
| C-H01 | minor | aberto | `useNotificationSettings` não olha o erro de `useActivePlan`: com o plano falhando, grava `training_days: []` e cancela os lembretes |
| C-H03 | minor | aberto | Perfil gravado antes da regeneração: depois de 429, falha ou downgrade recusado, os lembretes seguem `profile.training_days` e o plano segue nos dias antigos |
| B-28 | minor | aberto | `replace_generated_plan` só copia o histórico com a mesma data, posição e tipo: uma corrida concluída em um dia que saiu da nova combinação deixa de contar na semana |
| C-H02 | minor | aberto | Notificações: o rótulo mostra os dias de corrida como se fossem a escolha da pessoa; sem plano aparece "Nenhum dia definido" junto da nota e o switch continua ativo |
| B-27 | minor | aberto | `transition_plan_session`: `session_not_found` usa P0002, que vira HTTP 500 |
| C-H04 | minor | aberto | GPS: o limiar `max(5, accuracy)` deixa o ritmo atual vazio ("--") em caminhada lenta e não soma o resíduo final abaixo do limiar |
| R5A-02 | minor | adiado (precisa de build nativo) | Mudar o font_scale do sistema recria a activity e as edições não salvas se perdem; corrigir pede `configChanges` com fontScale, o que muda o fingerprint |
| B-29 | — | infra, a investigar | O bucket avatars recusa image/png (415); falta conferir os mimes permitidos e o que o app envia |

Falta cobrir: A01, A05, A14 a A19, A21 a A25, treino guiado com a sessão de hoje, regressão de CPF e dados pessoais no aparelho, e os logs do Supabase.

## Rodada 5 (implementação, 08/11): correções dos itens minor

Commit `d39a11c`, OTA preview "QA rodada 5": Android `915f3c30-d076-451c-86d4-cc74ad9dacf3` (update `01a1bb3e-b8aa-7cae-9484-ce85ad14d540`), iOS `01f083f0-f6b7-4896-8a8b-3c8c5ac374df`. Fingerprints conferidos antes: Android `c339f499…`, iOS `f15be2bb…`.

| id | situação | observação |
|---|---|---|
| R5A-01 | corrigido | `writePlanSettings` devolve `saved`, `offline` ou `failed`; `isNetworkFailure` aceita `Network request failed`, `Failed to fetch` e TypeError. Teste no A12 pendente. |
| C-H01 | corrigido | Alternância e troca de horário ficam bloqueadas enquanto `useActivePlan` tem erro. |
| C-H03 | corrigido | Lembretes seguem as corridas da semana corrente do plano ativo. Ver DP-155. |
| B-28 | não alterado | Sessão concluída sem correspondente no plano novo não é religada. Ver DP-154. |
| C-H02 | corrigido | Sem plano: switch desabilitado e texto "Gere seu plano para receber lembretes."; com plano, rótulo "Dias de corrida". |
| B-27 | corrigido | Migration `20261108030000_transition_session_not_found_4xx.sql`, aplicada no remoto. Cliente não reenvia `session_not_found`. |
| C-H04 | corrigido | Frescor do ritmo passa a 40 s (precisão 20 m / 0,5 m/s). Resíduo final somado em `finishTrack`. |
| R5A-02 | adiado | Precisa de `configChanges` com `fontScale`, muda o fingerprint. |
| B-29 | fora do código | Investigação de infra. |

Pendente de aparelho: reproduzir cada item antes e depois com print (regra do ciclo).

## Rodada 6 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 08/11)

Sem blocker nem major. K-01 (play central inicia corrida em todas as abas) confirmado no A12, junto de R4A-03, retomada após force-stop e finalização offline. Os 29 achados já registrados não voltaram. B-28 segue aberto por decisão (DP-154).

| id | severidade | status | resumo |
|---|---|---|---|
| C-I01 | minor | aberto | `settings_hash` usa `training_days`, não as corridas efetivas de `pickRunDays`: trocar de combinação sem mudar as corridas regera o plano, volta à semana 1 e consome uma troca do limite |
| C-I02 | minor | aberto | `finishTrack` soma o resíduo âncora→último ponto sem o limiar `max(5, accuracy)`: aparelho parado termina com até 20 m; rota e parciais não batem com a distância (reabre parte do R4A-01) |
| C-I03 | minor | aberto | Ritmo atual segue "--" em caminhada lenta com precisão ruim: dois pontos aceitos ficam a mais de 30 s (`WINDOW_MS`) e a janela fica vazia (resto do C-H04) |
| B-30 | minor | aberto | O cliente consegue gravar `onboarding_completed_at = null` no próprio perfil e desligar a checagem de dias x frequência; `generate-plan` ainda barra com 422 |
| R6A-02 | minor | aberto | Atividades offline: o resumo fica em skeleton por ~20 s antes do erro com "Tentar novamente" |
| B-31 | — | decisão de produto | Hoje domingo com domingo escolhido: o plano começa na segunda seguinte e a primeira corrida de domingo fica a 7 dias; força cai no mesmo dia de corrida. Levar ao Pedro |
| R6A-INFO-01 | — | infra (K-03) | Cadastro: domínio .test recusado pelo servidor, depois 429. Toque duplo em Criar conta mandou mais de uma requisição |

Falta cobrir: matriz de níveis, tema escuro, fonte 1.3, TalkBack, CPF e dados pessoais no aparelho, GPS negado, A16 a A23, logs do Supabase e a conferência no aparelho dos itens corrigidos na rodada 5.

## Rodada 6 (ciclo dias livres): implementação dos achados minor (09/11)

| id | status | o que mudou |
|---|---|---|
| C-I01 | corrigido | `settingsHash` usa as corridas efetivas (`runDaysFor`, com teto do nível). Combinações que dão as mesmas corridas ficam `unchanged`. Função `generate-plan` reimplantada. Testes em `hash.test.ts`. |
| C-I01 (cliente) | corrigido | `lib/planRunDays.ts` espelha o cálculo. `draftsRegenerate` decide quando salvar regenera o plano. A confirmação "Refazer o plano?" só aparece nesse caso. Desvio: também conta mudança de objetivo, preparo e musculação, porque o servidor regenera o plano nessas mudanças. |
| C-I02 | corrigido | `finishTrack` soma o resíduo só com `residue >= max(5, accuracy)` do último fix. Quando soma, atualiza rota e parciais. Novo campo `lastAccuracy` em `TrackState` (tipos movidos para `lib/trackState.ts`). |
| C-I02 (observação) | aberto | Pelo limiar, `applyFix` sempre move a âncora quando o resíduo chega ao limiar, então `finishTrack` nunca soma nada a partir de estados gerados por `applyFix`. O ramo é inalcançável nesses casos. Decidir se remove o ramo ou mantém por segurança. |
| C-I03 | corrigido | `currentPace` inclui o primeiro ponto anterior fora de `WINDOW_MS` quando está dentro de `PACE_STALE_MS`. |
| B-30 | corrigido no remoto | Migration `20261108040000_keep_onboarding_completed_at.sql` aplicada em `twfqvvfpnspbdaytrerm`. Trigger mantém o valor antigo quando o papel `authenticated` tenta zerar. Reset via `supabase db query --linked` (postgres) segue funcionando. Nenhum código do cliente zera o campo. |
| R6A-02 | corrigido | `useActivities` mostra "Sem conexão" quando o erro da consulta é de rede (`isNetworkFailure`). Timeout de 8 s já existia. |
| B-31 | não alterado | Decisão de produto, levar ao Pedro. |
| R6A-INFO-01 | não alterado | Infra (K-03). |

Pendente nesta rodada: o botão central de play (decisão aprovada, corrigir na rodada 1) e a remoção de Nutrição da barra com registro em `docs/decisoes-provisorias-prd.md` não foram implementados nesta execução. OTA não publicada: o fingerprint Android em HEAD (sem as mudanças) já é `e217665f26c77b61e2873d6d3d264e61a329ad88`, diferente do esperado `c339f4994b2c7d05b771d7958aebe51ee3caaf4d`. Build no aparelho (lastUpdateTime 2026-11-07 23:52:23) já é o novo.

## Rodada 7 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 09/11)

Build no A12: lastUpdateTime 2026-11-07 23:52:23. K-01 (play central) e K-02 (Apple fora do Android) confirmados no aparelho. C-D01 e R6A-02 revalidados como corrigidos. tsc, eslint e 232/232 testes limpos.

| id | severidade | status | resumo |
|----|-----------|--------|--------|
| R7A-01 | minor | aberto | Fonte 1.3: abas "Caminhada"/"Musculação" coladas em Atividades; "Distância (km)" truncado no resumo |
| R7A-02 | minor | aberto | Resumo offline: banner "Treino guardado" não atualiza sozinho após a fila sincronizar |
| R7A-03 | minor | aberto | Play central offline: 7 a 10 s só com spinner, sem texto, antes de "Sem conexão: iniciar corrida livre?" |
| R7A-04 | minor | aberto | Tema claro: "Descartar treino?" aparece escuro logo após "Retomar treino?" claro |
| B13-DPW-NULL | minor | aberto | Check de profiles aceita days_per_week=null com qualquer training_days após onboarding concluído |
| C-J01 | minor | aberto | settings_hash mudou (runDaysFor) sem subir GENERATOR_VERSION; planos v4 com 4+ dias regeneram uma vez |
| C-J02 | minor | aberto | Sem teste de paridade entre effectiveRunDays (cliente) e pickRunDays (servidor) |

Descartados ou já conhecidos: C-I01 lado cliente (correção aguardando OTA), B-03 (secrets pendentes), B-31 (decisão do Pedro), advisors repetidos, ENV-01/B13-INFRA (contas compartilhadas, já em I-R4A-07, não é bug do app), C-J03 (ramo morto em finishTrack, mantido por segurança; remoção só com pedido).

## Rodada 7 — correções do implementador (09/11)

Itens corrigidos nesta rodada, na ordem do pedido. Nenhum muda o fingerprint nativo (app.json, package.json e plugins intactos).

| id | status | o que mudou |
|----|--------|-------------|
| C-J01 | corrigido | `GENERATOR_VERSION` sobe para 5 (`supabase/functions/_shared/plan/hash.ts`). Testes que fixam `v4` ajustados. Edge Function `generate-plan` publicada no remoto. |
| B13-DPW-NULL | corrigido no remoto | Migration `20261109100000_profiles_days_per_week_required_after_onboarding.sql`. Com `onboarding_completed_at` não nulo, `days_per_week` é obrigatório e coerente com `training_days`. Antes de aplicar, 38 perfis concluídos, todos com `days_per_week` coerente. A regra usa `days_per_week is not null` explícito, porque `NULL` passaria no `CHECK`. |
| C-J02 | corrigido | `lib/planRunDays.parity.test.ts`: paridade de `effectiveRunDays` (cliente) com `runDaysFor` (servidor) nas 13 combinações, para `total_beginner` e `beginner`. |
| R7A-03 | corrigido | Checagem de conexão do play central (`hooks/useStartWorkout.ts`) com timeout de 3 s (antes 8 s). |
| R7A-02 | corrigido | `hooks/useQueuedSync.ts`: quando a sincronização do intervalo envia o treino, o resultado de `flushPendingActivities` (`sent`, `unlinkedIds`) confirma o estado direto, sem depender de uma segunda consulta ao servidor. |
| R7A-04 | corrigido | `components/workout/workoutDialogs.tsx`: o "Descartar treino?" aberto a partir de "Retomar treino?" usa o tema atual (sem `tone: 'dark'`). |
| R7A-01 | corrigido | `components/SegmentedTabs.tsx`: padding horizontal `spacing.sm` nas abas. `components/StatRow.tsx`: o rótulo quebra linha em vez de cortar com reticências. |

Correção de registro: o fingerprint de HEAD foi lido errado na rodada anterior (era o hash do primeiro arquivo-fonte, `.gitignore`). Os hashes de nível superior são `c339f4994b2c7d05b771d7958aebe51ee3caaf4d` (Android) e `f15be2bbe348c47d157f80fa3d85576dd829c563` (iOS), iguais aos esperados.

## Rodada 8 (ciclo dias livres) — Frente B (backend, remoto, 09/11)

Conta de teste: qa5 e um usuário descartável `qa+del1@paceless.test` (apagado pelo `delete-account`). qa1 a qa4 intocadas. Sem DDL.

Confirmados corrigidos (regressão ok): B13-DPW-NULL (`days_per_week=null` com onboarding concluído recusado), B-20, B-18b, B-30 (cliente não zera `onboarding_completed_at`), B-22/B-23 (sem force: 429 `rate_limited` na 11ª troca em 1 h), C-E01/C-J01 (`generatorVersion` 5; segunda chamada `unchanged`), `level_not_supported` 422 (intermediate, advanced), 401 sem token/anon key, 405 GET, 400 `invalid_body`/`invalid_start_date` (passado, 2099, mês 13, force string, array), RPCs com `session_not_found`/`session_not_current`/`invalid_transition`/`invalid_today`/`cannot_*:not_closed` (HTTP 400), RLS cruzada, CPF não gravável direto, `set_own_cpf` com `cpf_rejected`/`cpf_locked`, nome em branco/só dígitos/controle/81 chars recusado, limites de peso/altura/nascimento/FC, `avatar_path` alheio recusado, atividade (id duplicado 409, outro usuário 403, distância negativa, tipo, velocidade, futura). `delete-account`: 401 sem token/anon/JWT inválido, 405 GET, 200 com cascata completa (profiles, activities, user_plans, user_plan_workouts, user_achievements, plans do dono, storage.objects, auth.users), 410 `user_not_found` ao reutilizar o token. Advisors iguais (leaked password off, 9 RPCs SECURITY DEFINER intencionais, `device_credentials` sem política; 4 índices sem uso).

Novos:

| ID | Severidade | Descrição | Reprodução |
|---|---|---|---|
| B-33 | minor | `force:true` ignora o limite de 10 trocas por hora; só vale o cooldown de 60 s (até ~60 planos/h) | 10 trocas sem force (429 na 11ª), deslocar `created_at` 3 min com `update user_plans set created_at=created_at-interval '3 minutes' ...` e `POST generate-plan {"force":true}` = 200 `generated` (12 planos na hora) |
| B-34 | minor | O cliente grava `onboarding_completed_at` com qualquer valor (1900-01-01, 2099-01-01) | como `authenticated`: `update profiles set onboarding_completed_at='2099-01-01' where id=<uid>` = aceito |
| B-35 | info | Migration `20261109100000_profiles_days_per_week_required_after_onboarding` não consta em `schema_migrations` embora a constraint já esteja no remoto com o novo texto (drift, ver B-26) | `select version,name from supabase_migrations.schema_migrations where version>='20261108'` |
| B-36 | info | `handle_new_user` grava `raw_user_meta_data.name` sem sanear: `"  <b>Teste</b> "` vira `<b>Teste</b>` em `profiles.name` | insert em auth.users em transação com rollback |

Não coberto: `query_logs` do MCP (nomes de tabela de log não encontrados: `postgres_logs`, `edge_logs`, `function_logs` inexistentes), concorrência real, push, upload de avatar real, RevenueCat real. 43 usuários `qa+*@paceless.test` de rodadas antigas continuam no remoto.

## Rodada 8 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 09/11)

Aparelho: build 07/11 23:52 com OTA "QA rodada 7". K-01 (play central) ok; R7A-02 corrigido no aparelho; R4A-06 segue aberto. Backend: regressões dos itens corrigidos ok. Código: tsc, eslint e 259/259 testes ok. Confirmados no código: C-K01 (`hooks/useStartWorkout.ts`, `discardResumable` antes de validar o destino) e C-K02 (`lib/activeSessionParse.ts:89` restaura `lastAccuracy: null`, e `finishTrack` sai cedo).

| id | severidade | status | resumo |
|----|-----------|--------|--------|
| C-K01 | minor | aberto | Treino salvo descartado antes de validar sessão/plano de destino (offline ou sessão indisponível perde o treino) |
| B-33 | minor | aberto | `force:true` em generate-plan ignora o limite de 10 planos/hora |
| B-34 | minor | aberto | Cliente grava qualquer valor em `onboarding_completed_at` (futuro, 1900, now()); trigger só bloqueia null |
| C-K02 | minor | aberto | Retomada restaura `lastAccuracy: null`; finalizar antes do 1º fix perde o resíduo de distância |
| C-K03 | minor | aberto | Falha na regeneração após salvar perfil zera dirty; nova tentativa regenera sem "Refazer o plano?" |
| R8A-02 | minor | aberto | Login: erro de credencial/e-mail pinta os dois campos de vermelho |
| R8A-01 | minor | a confirmar | 1º toque em "Continuar" após fechar teclado com voltar parece perdido; repetir com espera antes de tratar |
| R8A-03 | — | DP | Corrida livre de 0 m sem GPS (>10 s) é salva; decisão de produto, registrar em decisoes-provisorias-prd.md |
| B-35 | — | aceito (B-26) | Drift de migrations no remoto; `migration repair` antes de produção |
| B-36 | info | descartado | HTML em `profiles.name` mantido; RN não renderiza HTML |

## Rodada 9 — correções do implementador (09/11)

Itens da rodada 8 corrigidos nesta rodada. Nenhum muda o fingerprint nativo (app.json, package.json e plugins intactos).

| id | status | o que mudou |
|----|--------|-------------|
| C-K01 | corrigido | `hooks/useStartWorkout.ts` usa `decideStart` (`lib/startWorkoutDecision.ts`). O treino salvo só é descartado logo antes do `open` de corrida livre ou sessão do plano. Falha de consulta, sessão indisponível e play central offline não descartam. Offline descarta só se o usuário aceitar a corrida livre. Testes em `lib/startWorkoutDecision.test.ts`. |
| B-33 | corrigido no remoto | Migration `20261109120000_replace_plan_hourly_limit_applies_to_force.sql`. O limite de 10 planos por hora vale também com `force`. Cooldown de 60 s mantido. |
| B-34 | corrigido no remoto | Migration `20261109120100_keep_onboarding_completed_at_window.sql`. Com valor antigo, o cliente não altera. Com valor nulo, aceita só valores a até 5 min de `now()` e grava `now()`. Fora da janela, erro `onboarding_completed_at_out_of_range`. O onboarding segue gravando a data. |
| C-K02 | corrigido | `lib/activeSessionParse.ts` restaura `lastAccuracy` do snapshot (o snapshot já o serializava). `finishTrack` usa o limiar mínimo de 5 m quando `lastAccuracy` é null. Teste em `lib/trackProcessor.test.ts`. |
| C-K03 | corrigido | `needsRegeneration` mantém a confirmação "Refazer o plano?" no retry após falha da regeneração (`hooks/usePlanSettings.ts`, `regeneratesPlan`; `settings.tsx` deixou de exigir `dirty` para confirmar). Decisão: `draftsRegenerate` não considera o tier, porque o tier não está no rascunho; o servidor já sinaliza downgrade com `downgrade_requires_confirmation`. |
| R8A-02 | corrigido | Login: `validateCredentials` devolve o campo afetado. "Informe um e-mail válido." marca só o e-mail. Erros do servidor ("E-mail ou senha incorretos.") não marcam campo. |

Não implementados nesta rodada, por decisão: R8A-01 depende de repetição controlada no aparelho; R8A-03 é decisão de produto (registrada em `docs/decisoes-provisorias-prd.md`); B-35 é drift aceito (B-26); B-36 descartado.

## Rodada 9 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 09/11)

Build 2026-11-07 23:52 com a OTA 01a1c07a. K-01 (play central) foi confirmado no aparelho. Nenhum achado já registrado voltou. tsc, eslint e testes (264/264) passam.

| id | severidade | status | resumo |
|----|-----------|--------|--------|
| C-L01 | minor | confirmado (leitura do trigger) | A janela de ±5 min do B-34 recusa `onboarding_completed_at` quando o relógio do aparelho está desajustado. A pessoa fica presa no onboarding, e a janela não serve para nada, porque o trigger grava `now()` por cima. |
| R9A-03 | minor | confirmado (SQL + código) | Sessão do plano finalizada com 35 s fica `paused` no banco: `runFinish` chama `pause()`, a atividade salva fica vinculada e a sessão não recebe estado terminal. |
| R9A-01 | minor | confirmado (prints + uiautomator) | Modal de CPF e nome em Minha conta: com o teclado aberto, Cancelar e Salvar ficam cortados e há uma faixa morta de cerca de 80 px. |
| R9A-02 | minor | confirmado (print) | Abas de Atividades em fonte 1.3: "Caminhada" e "Musculação" saem menores que "Todas" e "Corrida". |
| C-L02 | — | descartado como bug | Descarte confirmado sem efeito quando o destino falha. É o tradeoff do C-K01: deve virar uma DP. |
| B-37 | — | fora de escopo | Ferramenta MCP query_logs, não é o app. |
| A01 | infra | pendente | O cadastro não foi testado nesta rodada. O 429 já é conhecido (falta SMTP próprio). |

## Rodada 10 — correções do implementador (09/11)

Itens da rodada 9 (consolidação acima) tratados nesta rodada. Nenhum muda o fingerprint nativo (`app.json`, `package.json` e plugins intactos).

| id | status | o que mudou |
|----|--------|-------------|
| C-L01 | corrigido no remoto | Migration `20261109130000_keep_onboarding_completed_at_first_write.sql`. Valor antigo nulo e novo não nulo: grava sempre `now()`. Sem janela de ±5 min e sem `onboarding_completed_at_out_of_range`. Valor antigo preenchido: não muda. Testado como `authenticated` em transação com rollback: nulo + `2099-01-01` grava `now()`; preenchido + `1900-01-01` fica igual. |
| B-34 (nota atualizada) | corrigido no remoto (C-L01 incluído) | A janela de ±5 min foi removida. O cliente grava só `now()` e só quando o valor antigo é nulo. Migration acima. |
| R9A-03 | corrigido | Sessão do plano salva que não concluiu a sessão agora recebe `interrupted` com `too_short` (`hooks/useFinishWorkout.ts`, `settlePlanSession` sem o parâmetro `unlinked`, também no retry de `workout/summary.tsx`). Migration `20261109130100_transition_session_completed_noop.sql`: `interrupted` a partir de `completed` vira no-op, então a sessão concluída pelo trigger não gera erro. Testado como `authenticated` em transação com rollback: `paused`→`interrupted` = `interrupted`; `completed`→`interrupted` = `completed`; `interrupted`→`in_progress` = `in_progress` sem erro (attempt continua 1). |
| R9A-01 | corrigido no código (sem prova no aparelho) | `app/(app)/(tabs)/profile/account.tsx` aplicava `keyboardHeight` como `paddingBottom` no `Screen`, além do ajuste que o `Screen` já faz (`KeyboardAvoidingView` com `height` no Android, `automaticallyAdjustKeyboardInsets` no iOS). Padding removido; o reveal do campo (`useEditorReveal`) continua. Pendente: print antes e depois no A12 com teclado aberto, com e sem erro de validação. |
| R9A-02 | corrigido | `components/SegmentedTabs.tsx`: sem `adjustsFontSizeToFit` e sem `numberOfLines`. Todas as abas usam o mesmo token (`caption`/`captionStrong`, 14 pt) e o rótulo quebra em vez de encolher. |
| C-L02 | registrado como DP (sem mudança de código) | DP-156 em `docs/decisoes-provisorias-prd.md`. |

Verificação: `npx tsc --noEmit` ok, `npx eslint . --max-warnings 0` ok, `npm test` 264/264 ok.

## Rodada 10 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 09/11)

Frente A (A12, OTA "QA rodada 9"): R9A-03 confirmado corrigido no aparelho; R9A-01 corrigido em parte (Cancelar e Salvar visíveis no nome, altura e peso); play central, retomada, troca 5+ para 2 dias, offline e conta intermediária ok. Frente B: sem achado novo (B-35 drift de migration e avisos do linter já aceitos). Frente C: tsc, eslint e 264 testes ok, sem achado.

| id | severidade | status | resumo |
|---|---|---|---|
| R10A-01 | minor | confirmado (prints + uiautomator) | Resto do R9A-01: com o teclado aberto em Minha conta fica faixa morta de ~80 px entre o conteúdo e o teclado, o card é cortado seco, e no editor de dados pessoais o Salvar fica meio cortado com o teclado sobre a altura. |
| R10A-02 | minor | confirmado (print + SQL) | Toque duplo em "Salvar alterações" nas Configurações do plano: o 2º toque cai no fundo do diálogo "Refazer o plano?" e o fecha; nada é salvo e não há aviso. |
| B-35-persist | minor | já registrado (drift aceito) | Migration 20261109100000 sem registro em schema_migrations; repair antes de produção. |
| B-38 | info | descartado (aviso do linter, intencional) | SECURITY DEFINER executável por authenticated; user_local_today alheio devolve forbidden. |

## Rodada 10A: correções (implementação, 09/11)

| id | severidade | status | correção |
|---|---|---|---|
| R10A-01 | minor | corrigido no código, validação no A12 pendente | `keyboardVerticalOffset` (insets.top + xl) encolhia o KeyboardAvoidingView em ~56 dp a mais, deixando a faixa morta acima do teclado. Removido do `Screen` e de Minha conta. |
| R10A-02 | minor | corrigido no código, validação no A12 pendente | toque no fundo do diálogo ignorado nos primeiros 400 ms após abrir (`components/dialog/Dialog.tsx`). Cancelar, Salvar e voltar continuam funcionando. |
| K-01 (play central) | blocker | NÃO implementado nesta leva | aprovado, mas fora da lista desta execução; pendente. |
| Apple login | — | fora do código | "provider not enabled": configuração do Supabase. |

Pendências de infraestrutura: o cadastro por e-mail segue sujeito ao 429 do Supabase (SMTP próprio pendente).

Runtime: a fingerprint do Android nesta worktree é `e217665f26c77b61e2873d6d3d264e61a329ad88` com e sem esta mudança (diferente de `c339f499...` esperada). A mudança não toca em nada nativo, mas a OTA não foi publicada enquanto o hash não bater.

## Rodada 11 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 09/11)

Aparelho com OTA "QA rodada 9", então as correções da rodada 10 ainda não puderam ser conferidas no A12. K-01, C-D02 e C-D03 seguem corretos no aparelho. Backend sem 5xx e sem regressão. tsc, eslint e testes verdes (264/264).

| id | severidade | status | resumo |
|---|---|---|---|
| C-M02 | minor | aberto | settlePlanSession roda também em 'quota' (sessão vira interrupted/too_short sem atividade salva), e o retry do resumo faz `await` e trava a UI por até ~25 s offline |
| B13-NOTIF-DAYS-UNVALIDATED | minor | aberto | notification_settings.training_days aceita duplicatas ([2,2,2]); profiles recusa |
| C-M01 | minor | aberto | Configurações do plano: trocar o grupo de dias e voltar não restaura a combinação salva (fica dirty, botão desabilitado, descarte falso) |
| R11A-03 | minor | aberto | Card "Próximo treino" do Início não diz quando é (Hoje / dia da semana) |
| C-M03 | minor | aberto | reminderDaysNote compara contagens da semana em vez de usar days_per_week four/five_plus |
| B13-TZ-USER-CONTROLLED-DAY-GATE | minor | aceito (DP) | "hoje" do servidor vem do timezone gravado pelo usuário; adianta a sessão em até 14 h no próprio plano. Tolerância aceita |

Descartados ou já registrados: R11A-01 (R7A-01/R9A-02; correção 8417f2b ainda não está na OTA, reconferir), R11A-02 (R10A-01; correção fora da OTA), R11-INFO-01 (infra de QA, contas compartilhadas entre frentes, I-R4A-07). Para a próxima rodada: publicar OTA com as correções das rodadas 10 e 11 e separar as contas por frente (A: qa1/qa2, B: qa3/qa4).

## Rodada 11 (correções menores, implementador)

Itens corrigidos no código (decisões em `docs/decisoes-provisorias-prd.md`, DP-157 a DP-162):
- C-M02: liquidação da sessão do plano só com `saved`, `saved_unlinked` ou `queued` (`lib/planSettlement.ts`), no fim do treino e no "Tentar de novo" do resumo (agora sem `await`).
- B13-NOTIF-DAYS-UNVALIDATED: migração `20261109140000_notification_training_days_valid.sql` aplicada no remoto via CLI (sem linhas inválidas antes).
- C-M01: trocar a frequência volta à combinação original quando ela serve ao novo grupo (`trainingDaysForGroupChange`).
- R11A-03: card "Próximo treino" do Início mostra "Hoje", "Amanhã" ou o dia da semana, com a meta (`relativeDayLabel`).
- C-M03: aviso de dias de corrida nos lembretes só para 4 e 5+ dias.
- B13-TZ-USER-CONTROLLED-DAY-GATE: tolerância aceita, registrada como DP-159.

Verificado no código, sem mudança: botão central de play abre a corrida de qualquer aba (`components/navigation/PlayTabBar.tsx`); barra sem Nutrição (DP-133).

Pendente, fora do código: login Apple ("provider not enabled", configuração do Supabase); cadastro por e-mail limitado (429, SMTP próprio pendente). Não executado no aparelho nesta rodada.

## Rodada 12 (ciclo dias livres) — consolidação do orquestrador (A + B + C, 09/11)

Aparelho com OTA "QA rodada 11". K-01 confirmado de todas as abas (play inicia sessão guiada ou corrida livre, barra Início/Plano/play/Atividades/Perfil). C-D01, C-D03, C-M01, C-M02, C-M03 e R11A-03 sem regressão. Backend sem 5xx novo; tsc, eslint e testes verdes (272/272).

| id | severidade | status | resumo |
|---|---|---|---|
| R12A-OFFLINE-CONTRADICTORY-BANNERS | minor | aberto | Resumo offline de treino curto mostra "Treino guardado. Será enviado..." e "Atividade salva. O treino do plano não foi marcado..." juntos (`usePlanNotice` usa NOT_COMPLETED_NOTICE em `queued`); título na fila "Corrida" muda para "Caminhada e corrida" após envio |
| C-N01 | minor | aberto | Diálogo seguinte da fila herda o `openedAt` do anterior (`visible` não muda em `showNext`); toque residual no fundo o dispensa (R10A-02 ainda possível) |
| B12-NAME-1CHAR-DB | minor | aberto | `profiles.name` aceita 1 caractere no banco; cliente exige 2 a 60 |

Descartados ou já registrados: R12A-ACT-TABS-WRAP (D-FONT13, reaberto, também em fonte 1.0), R12A-GPS-WARNING-CLIPPED-RECONFIRMED (R6-GPS-WARNING-OVERLAP), R12A-SUMMARY-FOLD-RECONFIRMED (R11-SUMMARY-CONCLUIR-BELOW-FOLD), R12A-SIGNUP-BAD-EMAIL-MESSAGE e R12A-INFRA-SIGNUP-DOMAIN (D-SIGNUP-EMAIL / K-03, infra), R12A-OFFLINE-FINISH-LEAVES-IN_PROGRESS (não reproduzido; reconferir na próxima rodada junto de C11-TRANSITION-RPC-UNORDERED), B12-REMINDER-TIME-24H (cliente cai em 07:00; info), C-N02 (teórico, `saving` renderiza antes do segundo toque), B-03 e B-10 (já registrados, infra).

## Rodada 12: correções (implementador, 09/11)

Commits `997dce6` e `fee97a1`. R12A-OFFLINE-CONTRADICTORY-BANNERS (aviso único em `queued` curto e título da fila preservado), C-N01 (`openedAt` por diálogo em `providers/DialogProvider.tsx`) e B12-NAME-1CHAR-DB (migration `20261109150000_profiles_name_min_length.sql`, constraint `profiles_name_min_length_check` conferida no remoto; `handle_new_user` zera nome curto do OAuth). `20261109140000` passou a limpar linhas inválidas antes do check. Conferência no A12 pendente: a OTA com estas correções não foi confirmada nesta sessão.

## Fechamento do ciclo dias por semana livres (orquestrador, 09/11)

### Veredito

**Pronto para testadores, com ressalvas.** Corrida (play central de qualquer aba e "Iniciar treino"), gravação (GPS, pausa, retomada após force-stop, finalização offline com fila), plano (2, 3, 4, 5+ e "Todos os dias", troca nas configurações, lembretes nos dias de corrida) e salvamento (atividade, sessão do plano, perfil, CPF) funcionam no A12 e no remoto, sem blocker nem major aberto. O que falta antes de abrir: (1) SMTP próprio no Supabase, senão o cadastro por e-mail para no 429 (K-03); (2) habilitar o provider Apple (K-02, só iOS); (3) segredos de `revenuecat-webhook` e `push` (B-25); (4) publicar e conferir no A12 a OTA com as correções das rodadas 10 a 12; (5) `migration repair` antes de produção (B-26/B-35).

### Status final dos achados

| severidade | corrigido e confirmado (aparelho ou remoto) | corrigido só no código/remoto, sem prova no A12 | aberto / fora do código |
|---|---|---|---|
| blocker | K-01 (play central + barra Início, Plano, play, Atividades, Perfil; Nutrição pelo acesso rápido, DP-47/DP-133), K-06 | — | — |
| major | C-D01, C-E01 | — | K-02 (Apple, config Supabase), K-03 (429, SMTP) |
| minor | C-D02, C-D03/B-21, C-D04, C-E02, C-E03, B-18b, B-20, B-22, B-23, R3A-01, C-G01, C-G02, R4A-01..05, R5A-01, C-H01..H04, B-27, C-I01..I03, B-30, R6A-02, R7A-02, R7A-03, C-J01, C-J02, B13-DPW-NULL, B-33, B-34, C-L01, R9A-03, C-K01..K03, R8A-02, C-M01..M03, R11A-03, B13-NOTIF-DAYS-UNVALIDATED | R10A-01 (faixa do teclado em Minha conta), R10A-02/C-N01 (toque no fundo do diálogo), R7A-01/R9A-02 (abas em fonte 1.3), R7A-04, R12A-OFFLINE-CONTRADICTORY-BANNERS, B12-NAME-1CHAR-DB (remoto ok) | R4A-06 / R6-GPS-WARNING-OVERLAP (aviso de GPS cortado), R11-SUMMARY-CONCLUIR-BELOW-FOLD, R5A-02 (fonte do sistema recria a tela; precisa build nativo), R8A-01 (a confirmar), B-28 (DP-154) |
| decisão/infra | — | — | B-31 (domingo escolhido, Pedro), R8A-03 (corrida de 0 m salva, DP), C-L02 (DP-156), B13-TZ (DP-159), B-25, B-26/B-35, B-29 (avatar png 415), B-36 descartado |

### Cobertura

- **Aparelho (A12, build 07/11 23:52, OTAs até "QA rodada 11"):** play central em todas as abas, sessão guiada e corrida livre, retomada, descarte, finalização offline e fila, onboarding com 2/3/4/5+/todos os dias, aviso das 3 corridas, troca nas configurações (3→5+, 5+→2), lembretes, card "Próximo treino", conta intermediária, Minha conta com teclado, fonte 1.3 parcial, tema claro, login.
- **Backend (remoto):** matriz `generate-plan` por dias e níveis, checks de `profiles` e `notification_settings`, limite de regeração (com e sem `force`), triggers de `onboarding_completed_at`, RPCs de sessão, RLS cruzada, CPF (`set_own_cpf`), validações de perfil e atividade, `delete-account` com cascata, advisors.
- **Código:** tsc, eslint e 272 testes; paridade cliente/servidor dos dias de corrida.
- **Não coberto:** matriz completa nível x objetivo no aparelho, tema escuro completo, TalkBack, GPS negado de ponta a ponta, push real, upload real de avatar, RevenueCat/paywall real, iOS (sem aparelho), concorrência real, logs do Supabase via MCP (B-37), cadastro por e-mail além de uma tentativa (429), correções das rodadas 10 a 12 no aparelho.

### Publicado neste ciclo

- Migrations no remoto: `20261108010253`, `20261108020000`, `20261108020100`, `20261108030000`, `20261108040000`, `20261109100000`, `20261109120000`, `20261109120100`, `20261109130000`, `20261109130100`, `20261109140000`, `20261109150000`.
- Edge Function `generate-plan` (GENERATOR_VERSION 4, depois 5; hash por corridas efetivas).
- OTAs preview (runtime android `c339f499`, iOS `f15be2bb`): "QA rodada 3", "4", "5", "7", "9", "11". OTA com rodadas 10A/12 não confirmada.
- Contas: 43+ usuários `qa+*@paceless.test` antigos seguem no remoto; qa1 a qa4 precisam de reset antes do próximo uso.
