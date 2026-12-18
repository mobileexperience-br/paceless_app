# Treino adaptativo v1: implementação

Fonte das regras: [pesquisa/treino-adaptativo.md](./pesquisa/treino-adaptativo.md), seção 5.1. Sem LLM. Toda decisão roda no servidor.

## Peças

| Peça | Onde | O que faz |
|---|---|---|
| Motor de regras | `supabase/functions/_shared/adapt/rules.ts`, `cap.ts`, `reason.ts` | Regras 0 a 9, trava de 110% / +5 min, limite de confiança, piso da semana 1, cold start e texto PT-BR |
| Snapshot → entradas | `_shared/adapt/snapshot.ts` | Converte o jsonb de `adapt_week_snapshot` em `WeekInputs`. RPE vem de `session_feedback.rpe` ou de `activities.perceived_effort` |
| Orquestração | `_shared/adapt/run.ts` | Lista usuários devidos, decide e aplica. Erro de um usuário não para os outros |
| Edge Function | `supabase/functions/adapt-plan-weekly` | Só aceita `x-cron-secret` igual a `ADAPT_CRON_SECRET`. Usa a service role |
| Tabelas | migration `20261218101000` | `session_feedback` (imutável para o cliente, só `select` e `insert` com RLS de dono) e `plan_adjustments` (cliente só lê as suas). `user_plans.paused_at` |
| Movimentos do plano | migration `20261218102000` | `_advance_plan_week_for`, `_repeat_plan_week_for`, `_step_back_plan_week_for`. Sem `execute` para `anon`/`authenticated` |
| Aplicação | migration `20261218103000` | `apply_plan_adjustment` (só `service_role`, idempotente por `user_plan_id + semana + tentativa + source`). `advance_plan_week` e `repeat_plan_week` passam a usar os movimentos internos e registram `source = 'manual'` |
| Dados da semana | migration `20261218104000` | `adapt_due_users` e `adapt_week_snapshot` (só `service_role`) |
| Retomada | migration `20261218105000` | `resume_plan(p_today)` para o dono (`auth.uid()`) |
| UI | `components/workout/PainCheck.tsx`, `SessionFeedback.tsx`, `components/plan/AdaptationCards.tsx`, `hooks/useAdaptation.ts`, `lib/adaptation.ts` | Dor pós-corrida no resumo, card "Ajuste da semana", banner de plano pausado e pergunta de dor no dia seguinte, na aba Plano |

## Comportamento

- Semana fechada (regra de `plan_week_state`) e sem ajuste para a tentativa atual entra na fila do cron.
- `advance` sem `can_advance` (abaixo do mínimo ou semana travada do plano free) vira `repeat`. Verdict não aplicável (última semana ou plano travado) não é gravado: o usuário decide pelo botão como hoje.
- `regress` volta N semanas e cria tentativas novas para as semanas entre o alvo e a atual, para que o avanço seguinte não encontre sessões já concluídas.
- `pause` volta 1 semana e grava `paused_at`. O cron ignora planos pausados. O avanço manual fica bloqueado (`cannot_advance:paused`). "Estou sem dor, retomar plano" chama `resume_plan`.
- A trava de segurança (`capped`, `cap_seconds`) é gravada em `plan_adjustments` e aparece no texto, mas a duração da sessão ainda não é cortada no player (pendente).

## Testes

- `npm test`: inclui `snapshot.test.ts` e `run.test.ts`.
- `supabase/tests/adaptive.sql`: 31 asserções (RLS, grants, avanço, repetição, regressão com tentativas novas, pausa, retomada, log manual, idempotência). Rodar contra banco local: `psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/adaptive.sql`. Termina com `rollback`.
- Supabase local: com um `config.toml` gerado por `supabase init` fora do repo, as migrations sobem com `supabase start`. A migration `20261103010000` usa `create function` para funções que já existem e falha num banco limpo; localmente foi trocada por `create or replace` só na cópia.

## Deploy em produção (ordem)

Nada disso foi aplicado. Fazer só com aprovação.

1. `supabase migration list` para conferir o que está pendente.
2. Aplicar as migrations `20261218101000` a `20261218105000`, nessa ordem.
3. `supabase secrets set ADAPT_CRON_SECRET=<valor forte>`.
4. `supabase functions deploy adapt-plan-weekly --no-verify-jwt`.
5. Guardar o mesmo segredo no Vault e agendar o cron às 03:00 BRT (06:00 UTC), com `pg_cron` e `pg_net` habilitados:

```sql
select vault.create_secret('<valor forte>', 'adapt_cron_secret');
select cron.schedule('adapt-plan-weekly', '0 6 * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/adapt-plan-weekly',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'adapt_cron_secret')
    )
  );
$$);
```

6. Publicar o app (OTA) só depois dos passos 2 a 5. Antes disso a UI esconde os cards (consulta falha e o hook devolve vazio), mas o registro de dor pós-corrida falharia.
