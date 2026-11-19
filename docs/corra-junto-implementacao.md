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
