# Corra Junto — notas de implementação

Complementa `docs/spec-corra-junto.md`. Registra o que foi decidido durante a implementação e o que falta para ir ao ar.

## Decisões provisórias em vigor

Valem as recomendações D1 a D10 da spec enquanto o Pedro não responde. Os limites ficam na tabela `corra_limits` (e com o mesmo padrão em `supabase/functions/_shared/corra/limits.ts`), então dá para trocar sem deploy de código.

## Ajustes em relação à spec

- `corra_blocks` foi criada na migration de perfis, porque `corra_blocked_between` depende dela.
- Aceitar, recusar e cancelar convite passam pela action `respond_invite` da function `corra`, para enviar o push de "convite aceito". As confirmações pós-corrida continuam por RLS direto na tabela.
- `corra_event_people`, `corra_public_profile`, `corra_my_blocks`, `corra_my_standing` e `corra_appeal` são RPCs extras para as telas de evento, perfil, bloqueados e recurso.
- A fase é derivada do `level` do perfil e da semana atual do plano (`lib/corraPhase.ts`): iniciante total fica em "Caminhada e corrida" nas 4 primeiras semanas.
- Verificação de telefone usa o OTP de troca de telefone do Supabase Auth (`updateUser({ phone })` + `verifyOtp` com `phone_change`). O provedor de SMS precisa estar configurado no Supabase.
- O hash do telefone usa um pepper (`CORRA_PHONE_PEPPER`), para não ser revertido por força bruta.
- Selos do Corra Junto não aparecem na tela de conquistas com a flag desligada.
- Com a flag ligada, a barra de abas passa a ter 5 abas, com o botão de treino centralizado.
- A tela de moderação fica em `app/(app)/moderation.tsx` e é acessada pelas configurações do Corra Junto, só para quem está em `corra_moderators`.

## Para ir ao ar (quando o Supabase voltar)

1. Aplicar as migrations `20261120*` e o seed `supabase/seed/ibge_cities.sql`.
2. Habilitar `pg_trgm`, `pg_cron` e `pg_net` (as migrations já pedem).
3. Rodar `supabase/tests/corra_rls.sql` com `supabase db query --linked`.
4. Secrets da function: `CORRA_JUNTO_ENABLED=true`, `CORRA_CRON_SECRET`, `CORRA_PHONE_PEPPER` e o `PUSH_FUNCTION_SECRET` já existente.
5. No Vault: `corra_function_url` (URL da function `corra`) e `corra_cron_secret` (mesmo valor do secret), usados pelo job de lembretes.
6. Publicar a function `corra` e ligar `EXPO_PUBLIC_CORRA_JUNTO_ENABLED=true` no build de teste.
7. Cadastrar os moderadores em `corra_moderators`.
8. Revisão do advogado nos textos de `content/legal/corraJunto.ts`.

## Endurecimento de segurança e limites (revisão de 20/11)

Decisões provisórias, até o Pedro confirmar:

- **Troca de cidade** só pela RPC `corra_set_city`, com carência de 30 dias entre trocas (`corra_profiles.city_changed_at`). `city_id` saiu do grant de update, então não dá para trocar por PATCH direto. A reativação pelo `corra_activate` segue a mesma carência.
- **Visibilidade por cidade:** a lista de pessoas (`corra_public_profiles`) e a de eventos (`corra_city_events`, que substitui a view `corra_events_public`) só respondem para a cidade do perfil ou para a cidade de uma viagem ainda não encerrada, e viagem depende de `travel_mode` liberado para o tier em `corra_limits`.
- **Modo viagem e filtros avançados** são lidos de `corra_limits` no servidor (`corra_feature_allowed`). O filtro "percurso acessível" é aplicado dentro de `corra_city_events` e devolve `premium_required` para quem não tem o recurso; o bloqueio no app é só UX.
- **18+ é autodeclarado** pela data de nascimento do perfil. Na primeira ativação a data é copiada para `corra_profiles.birth_date` e é essa cópia que vale enquanto o perfil do Corra Junto existir; mudar a data no perfil depois não muda o resultado. Apagar os dados do Corra Junto zera a cópia.
- **Presença:** "Confirmar presença sem atividade" continua existindo, mas só presença com atividade vinculada conta para `events_attended` no perfil público e para os selos.
- **Funções por uuid** (`corra_is_adult`, `corra_is_active`, `corra_is_premium`) ficaram só para `service_role`. As policies usam `corra_self_active()` e `corra_feature_allowed(key)`, que olham só o próprio usuário.
- **Concorrência nos limites:** triggers `before insert` em `corra_events`, `corra_invites` e `corra_event_participants` pegam um advisory lock por usuário e recontam `future_events_created`, `events_created_per_week`, `invites_per_week` e `future_events_joined`. A checagem na Edge Function continua como resposta rápida. Sem linha em `corra_limits`, o trigger trata como ilimitado (a Edge Function usa o padrão do código).
