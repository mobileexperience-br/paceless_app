# Corra Junto — Especificação técnica

Referência de produto: `docs/planejamento-corra-junto.md`. Esta especificação cobre a feature inteira (eventos em grupo, convite 1:1 com chat, modo viagem, avaliação e confirmação pós-corrida contando no plano, segurança, denúncia e moderação), implementada de uma vez, como lista ordenada de tarefas (seção 12).

## 1. Decisões provisórias

As perguntas da seção 10 do planejamento ainda estão com o Pedro. Até a resposta, valem as recomendações do próprio documento. Cada uma está isolada em constante ou tabela para trocar sem refatorar.

| # | Tema | Padrão provisório | Onde mora |
|---|---|---|---|
| D1 | Formato | Eventos em grupo **e** convite 1:1, ambos entregues | — |
| D2 | Free vs premium | Ver, entrar e criar evento: livre (criar exige verificação). Convite 1:1: 1 por semana no free, ilimitado no premium. Modo viagem: premium. Filtros avançados e destaque: premium | `corra_limits` (tabela) + `_shared/corra/limits.ts` |
| D3 | Público | Iniciantes; agrupamento por fase do plano, nunca por pace | `lib/corraPhase.ts` |
| D4 | Moderação | Fila no banco, resposta em até 24h, responsável a definir | `corra_reports.due_at` |
| D5 | Eventos só para mulheres | Fora até decisão; coluna `audience` já existe com valor único `all` | `corra_events.audience` |
| D6 | Nome | "Corra Junto" em constante de copy | `lib/corraCopy.ts` |
| D7 | Retenção de mensagens | 90 dias após o evento (ou após o último contato no 1:1) | job `corra_purge` |
| D8 | Mural | Atualiza ao abrir e ao puxar para baixo; sem realtime | `hooks/useCorraBoard.ts` |
| D9 | Mapa | **Lista**, não mapa: `react-native-maps` não está no projeto e exigiria lib nova e nova build | — |
| D10 | Viagem | Dados de viagem apagados no dia seguinte à data final | job `corra_purge` |

## 2. Feature flag

- `EXPO_PUBLIC_CORRA_JUNTO_ENABLED`, desligada por padrão. Em `lib/featureFlags.ts`:
  `export const corraJuntoEnabled = process.env.EXPO_PUBLIC_CORRA_JUNTO_ENABLED === 'true';`
- Adicionar a variável ao `.env.example` e à lista do `CLAUDE.md` (com aprovação).
- Com a flag desligada: a aba não é registrada no `(tabs)/_layout.tsx` (`href: null`), as rotas `corra/*` redirecionam para `/`, e nenhum hook do Corra Junto faz requisição.
- No servidor: secret `CORRA_JUNTO_ENABLED` nas edge functions; se diferente de `true`, respondem `403 feature_disabled`. Assim a flag não é burlável pelo client.

## 3. Telas e navegação (expo-router)

Nova aba **Corra Junto** entre "Atividades" e "Perfil", ícone `Users` (lucide). Pasta `app/(app)/(tabs)/corra/` com `_layout.tsx` (Stack, mesmo padrão de `profile/_layout.tsx`). O `screenListeners.focus` do layout de abas passa a fazer `popStackToRoot` também para `corra`.

| Rota | Tela | Conteúdo |
|---|---|---|
| `corra/index` | Início | Sem perfil ativo → CTA "Ativar perfil". Com perfil: segmentos "Eventos" / "Pessoas" / "Convites" (`SegmentedTabs`), cidade atual no topo, atalho modo viagem |
| `corra/activate` | Ativar perfil | Explicação, consentimento LGPD separado, aceite da política de conduta e termos, data de nascimento (se faltar), cidade, foto opcional, prévia "como os outros te veem" |
| `corra/city` | Escolher cidade | Busca na lista IBGE (seção 5.3), resultado em `ListRow` |
| `corra/events/index` | Lista de eventos | Filtros: fase, período do dia, data; filtros avançados (percurso acessível, distância do treino) só premium. Estado vazio (seção 3.1) |
| `corra/events/new` | Criar evento | Título, data/hora, ponto público (texto + bairro), percurso plano/acessível, capacidade (3–20), fase alvo, treino de referência = treino do dia do criador |
| `corra/events/[id]` | Detalhe | Fase, horário, bairro, quem criou (histórico: eventos realizados e taxa de comparecimento), confirmados. Local exato e mural só para participantes. Ações: entrar, sair, compartilhar com contato de confiança, ligar 190, denunciar |
| `corra/events/[id]/board` | Mural | Mensagens de texto, enviar, silenciar, denunciar mensagem, bloquear autor |
| `corra/events/[id]/checkin` | Pós-evento | Check-in de presença, vincular a atividade registrada, avaliação |
| `corra/people` | Pessoas | Perfis públicos reduzidos da cidade, por fase. Ação "Convidar" |
| `corra/people/[id]` | Perfil público | Primeiro nome, foto, fase, cidade, selos. Convidar, bloquear, denunciar |
| `corra/invites/new` | Novo convite | Data, horário, local público, mensagem curta opcional |
| `corra/invites/[id]` | Convite | Aceitar / recusar / cancelar. Após aceite: chat, compartilhar, 190, check-in e confirmação dupla |
| `corra/invites/[id]/chat` | Chat 1:1 | Só existe com convite `accepted` |
| `corra/travel` | Modo viagem | Cidade de destino + datas; lista de eventos e pessoas do destino nesse intervalo |
| `corra/settings` | Configurações | Visibilidade, notificações do Corra Junto, bloqueados, pausar perfil, apagar todos os dados |

Rotas de profundidade usam `ThemedStack`. Dialogs com `useDialog`. Push abre a rota pelo campo `data.route` (seção 7).

### 3.1 Estado vazio

Nunca "nenhum resultado" sozinho. Ordem: eventos oficiais do Paceless (`is_official = true`) na cidade; CTA "Criar o primeiro evento"; botão "Me avise quando houver evento perto" (grava `corra_city_watch`). Sem mock data: se não houver eventos oficiais, só os dois CTAs.

### 3.2 Acessibilidade

`accessibilityLabel` em toda ação; distâncias e horários lidos por extenso; "Caminhada e corrida" é fase válida; badge "Percurso plano/acessível".

## 4. Modelo de dados

Uma migration por bloco, prefixo `2026112…`. Todas as tabelas com RLS ativo, `set_updated_at` reaproveitado, `search_path = ''` em funções `security definer`, `revoke ... from public, anon` em RPCs.

### 4.1 Pré-requisito: data de nascimento

`profiles.birth_date` já existe (`20261105000000_profiles_personal_data.sql`), opcional. Não muda para obrigatória no app; o 18+ é exigido só para ativar o Corra Junto, pela função:

```sql
create function public.corra_is_adult(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.birth_date <= (current_date - interval '18 years')::date
    from public.profiles p where p.id = p_user), false);
$$;
```

### 4.2 Cidades IBGE

Não existe dataset local no repositório. Sem lib nova:

- Script `scripts/ibge-cities.mjs` (Node puro, `fetch` nativo) baixa `https://servicodados.ibge.gov.br/api/v1/localidades/municipios`, normaliza (id IBGE de 7 dígitos, nome, UF, nome sem acento em minúsculas) e gera `supabase/seed/ibge_cities.sql` (≈5.570 linhas, commitado).
- Tabela `public.ibge_cities (id integer primary key, name text, uf char(2), search_name text)`, índice `pg_trgm` em `search_name` se a extensão estiver disponível; senão `text_pattern_ops` com prefixo.
- RLS: `select` para `authenticated`; sem escrita.
- Client busca com `.ilike('search_name', '%termo%').limit(20)`, normalizando acentos com `String.prototype.normalize('NFD')` (função em `lib/corraCity.ts`, testada).

Nunca se guarda coordenada do usuário. A região é a cidade (`city_id`). O bairro do evento é texto livre do criador.

### 4.3 Tabelas

Ordem de criação: `corra_invites` antes de `corra_messages` (FK).

```sql
create table public.corra_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  city_id integer not null references public.ibge_cities (id),
  phase text not null check (phase in ('walk_run','run_5k','run_10k','maintain')),
  plan_week smallint check (plan_week between 1 and 52),
  show_photo boolean not null default true,
  status text not null default 'active' check (status in ('active','paused','suspended','banned')),
  consent_at timestamptz not null,
  conduct_accepted_at timestamptz not null,
  verified_phone boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.corra_events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users (id) on delete cascade,
  city_id integer not null references public.ibge_cities (id),
  title text not null check (char_length(title) between 3 and 60),
  neighborhood text not null check (char_length(neighborhood) between 2 and 60),
  meeting_point text not null check (char_length(meeting_point) between 3 and 140),
  starts_at timestamptz not null,
  duration_min smallint not null check (duration_min between 15 and 180),
  phase text not null,
  reference_workout jsonb,
  accessible_route boolean not null default false,
  capacity smallint not null check (capacity between 3 and 20),
  audience text not null default 'all' check (audience in ('all')),
  is_official boolean not null default false,
  is_featured boolean not null default false,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled','done','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.corra_event_participants (
  event_id uuid references public.corra_events (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  muted boolean not null default false,
  attended boolean,
  activity_id uuid references public.activities (id) on delete set null,
  primary key (event_id, user_id)
);

create table public.corra_messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.corra_events (id) on delete cascade,
  invite_id uuid references public.corra_invites (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check ((event_id is null) <> (invite_id is null))
);

create table public.corra_invites (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  starts_at timestamptz not null,
  meeting_point text not null check (char_length(meeting_point) between 3 and 140),
  city_id integer not null references public.ibge_cities (id),
  note text check (char_length(note) <= 200),
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','cancelled','expired','done')),
  sender_confirmed_at timestamptz,
  recipient_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create table public.corra_trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  city_id integer not null references public.ibge_cities (id),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on and ends_on - starts_on <= 30)
);

create table public.corra_ratings (
  id uuid primary key default gen_random_uuid(),
  rater_id uuid not null references auth.users (id) on delete cascade,
  event_id uuid references public.corra_events (id) on delete cascade,
  invite_id uuid references public.corra_invites (id) on delete cascade,
  score smallint not null check (score between 1 and 5),
  felt_safe boolean not null,
  created_at timestamptz not null default now(),
  check ((event_id is null) <> (invite_id is null)),
  unique (rater_id, event_id),
  unique (rater_id, invite_id)
);

create table public.corra_blocks (
  blocker_id uuid references auth.users (id) on delete cascade default auth.uid(),
  blocked_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.corra_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  event_id uuid references public.corra_events (id) on delete set null,
  message_id uuid references public.corra_messages (id) on delete set null,
  reason text not null check (reason in ('harassment','violence','spam','fake','minor','other')),
  details text check (char_length(details) <= 500),
  context jsonb not null default '[]',
  severity text not null check (severity in ('high','normal')),
  status text not null default 'open' check (status in ('open','actioned','dismissed','appealed')),
  due_at timestamptz not null,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.corra_city_watch (
  user_id uuid references auth.users (id) on delete cascade default auth.uid(),
  city_id integer references public.ibge_cities (id),
  primary key (user_id, city_id)
);

create table public.corra_banned_phones (
  phone_hash text primary key,
  banned_at timestamptz not null default now()
);

create table public.corra_moderators (
  user_id uuid primary key references auth.users (id) on delete cascade
);
```

Índices: `corra_events (city_id, starts_at) where status = 'scheduled'`, `corra_event_participants (user_id)`, `corra_messages (event_id, created_at)`, `corra_messages (invite_id, created_at)`, `corra_invites (recipient_id, status)`, `corra_invites (sender_id, created_at)`, `corra_reports (status, due_at)`, `corra_trips (city_id, starts_on, ends_on)`.

Preferências de push: três colunas novas em `notification_settings` (`corra_event_updates`, `corra_messages`, `corra_reminders`, `boolean not null default true`).

### 4.4 Perfil público reduzido

Ninguém lê `corra_profiles` nem `profiles` de outra pessoa. Leitura pública é só por RPC `security definer` que já aplica bloqueio e status:

```sql
create function public.corra_public_profiles(p_city integer, p_phase text default null)
returns table (user_id uuid, first_name text, avatar_path text, phase text, plan_week smallint,
               city_id integer, events_attended integer)
language sql stable security definer set search_path = '' as $$
  select c.user_id, split_part(p.name, ' ', 1),
         case when c.show_photo then p.avatar_path end,
         c.phase, c.plan_week, c.city_id,
         (select count(*)::int from public.corra_event_participants ep
            where ep.user_id = c.user_id and ep.attended)
  from public.corra_profiles c
  join public.profiles p on p.id = c.user_id
  where c.status = 'active'
    and c.user_id <> auth.uid()
    and (c.city_id = p_city or exists (select 1 from public.corra_trips t
          where t.user_id = c.user_id and t.city_id = p_city and current_date between t.starts_on and t.ends_on))
    and (p_phase is null or c.phase = p_phase)
    and public.corra_is_active(auth.uid())
    and not public.corra_blocked_between(auth.uid(), c.user_id)
  limit 50;
$$;
```

Funções auxiliares `corra_is_active(uuid)` e `corra_blocked_between(uuid, uuid)` (`stable security definer`). O nome da coluna de avatar segue o que `lib/avatar.ts` já usa (conferir na implementação).

### 4.5 RLS

| Tabela | select | insert | update | delete |
|---|---|---|---|---|
| `corra_profiles` | só o dono | só o dono, via `corra_activate` RPC (checa 18+) | dono, colunas `city_id, phase, plan_week, show_photo, status in (active, paused)` — trigger impede trocar para `suspended/banned` | dono |
| `corra_events` | `status='scheduled'` e `corra_is_active(auth.uid())` e sem bloqueio com o criador, **via view `corra_events_public`** sem `meeting_point`; tabela base só para criador e participantes | nenhuma (edge function) | criador: só `status → cancelled` | nenhuma |
| `corra_event_participants` | participantes do mesmo evento | nenhuma (edge function) | o próprio: `muted`, `attended`, `activity_id` (trigger valida janela pós-evento e dono da atividade) | o próprio (sair) |
| `corra_messages` | participantes do evento ou partes do convite `accepted`, `hidden = false`, sem bloqueio com o autor | nenhuma (edge function, filtro de palavras) | nenhuma | nenhuma |
| `corra_invites` | remetente e destinatário | nenhuma (edge function, limite semanal) | destinatário: `pending → accepted/declined`; remetente: `→ cancelled`; ambos: própria coluna `*_confirmed_at` | nenhuma |
| `corra_trips` | dono | dono, se premium (check por função `corra_is_premium`) | dono | dono |
| `corra_ratings` | o próprio | o próprio, só se participou/aceitou e o horário passou | nenhuma | nenhuma |
| `corra_blocks` | o próprio `blocker_id` | o próprio | nenhuma | o próprio |
| `corra_reports` | o próprio (sem `context`) | nenhuma (edge function) | nenhuma | nenhuma |
| `corra_city_watch` | dono | dono | — | dono |
| `corra_banned_phones`, `corra_moderators` | nenhuma | nenhuma | nenhuma | nenhuma |

A view `corra_events_public` roda como dona (sem `security_invoker`), filtra por `corra_is_active(auth.uid())` e bloqueio, expõe `participant_count` e `creator_first_name`, e nunca `meeting_point`. O local exato vem da RPC `corra_event_detail(p_event uuid)`, que só devolve `meeting_point` se `auth.uid()` for participante.

Moderação: RPCs `corra_mod_queue()`, `corra_mod_resolve(p_report uuid, p_action text)` exigem `exists (select 1 from corra_moderators where user_id = auth.uid())`.

### 4.6 Contando no plano

- Ninguém marca sessão do plano por evento. A pessoa registra a corrida pelo fluxo atual (`activities`), e o trigger existente `link_activity_to_plan_workout` faz o vínculo com o treino do dia.
- Check-in pós-evento grava `attended = true` e `activity_id` (atividade do próprio usuário com início dentro de `starts_at ± 3h`). Trigger valida.
- 1:1: ao gravar as duas confirmações (`sender_confirmed_at` e `recipient_confirmed_at`), trigger passa o convite para `done`. A atividade de cada um conta pelo mesmo trigger do plano; a confirmação dupla gera o selo social.
- Selos: novas linhas em `achievements` (`corra_first_event`, `corra_five_events`, `corra_first_pair`), concedidos por trigger em `corra_event_participants`/`corra_invites`, reaproveitando `user_achievements`.

### 4.7 Limpeza (D7, D10)

Função `corra_purge()` agendada com `pg_cron` (se não estiver habilitado, habilitar na migration com `create extension if not exists pg_cron`): apaga mensagens 90 dias após o evento/último contato, viagens com `ends_on < current_date`, convites `pending` passados para `expired`, eventos passados para `done`.

### 4.8 Apagar tudo

`delete-account` já apaga `auth.users` (cascade cobre tudo). Para "apagar só o Corra Junto", RPC `corra_delete_my_data()` remove perfil, participações, convites, viagens, bloqueios, watch e as mensagens da pessoa. Denúncias feitas pela pessoa ficam com `reporter_id = null`.

## 5. Edge functions

Pasta `supabase/functions/corra/` com roteamento por `action` (um deploy só), e lógica pura em `supabase/functions/_shared/corra/` para testar com `node --test`. Mesmo padrão de `generate-plan` (cliente com JWT do usuário + cliente service role para escrita).

| action | Regras |
|---|---|
| `create_event` | perfil ativo, 18+, `verified_phone = true` (senão `403 verification_required`), máx. 2 eventos futuros por pessoa, máx. 3 criados por semana, `starts_at` entre +2h e +30 dias, filtro de palavras em título/ponto, cria participação do criador, avisa `corra_city_watch` da cidade |
| `join_event` | perfil ativo, 18+, sem bloqueio com criador ou participantes, capacidade (`select ... for update`), máx. 5 eventos futuros, não passado. Push para o criador |
| `post_message` | participante (ou parte do convite `accepted`), sem bloqueio, filtro de palavras, máx. 20 mensagens por 10 min. Push para quem não silenciou |
| `send_invite` | ambos ativos, sem bloqueio, cidade do destinatário = cidade (ou viagem) do remetente, horário +2h a +14 dias, limite semanal por `corra_limits` (free 1, premium ilimitado; premium via `subscriptions` como em `enroll_in_plan`), máx. 1 convite pendente por par |
| `report` | grava denúncia com `context` = últimas 20 mensagens do evento/convite (service role), `severity` = `high` para `harassment`, `violence`, `minor`; `high` suspende o alvo na hora (`status = 'suspended'`) e envia para revisão humana; `due_at = now() + 24h`. Nunca suspensão automática por contagem |
| `verify_phone` | usa o telefone do Supabase Auth (OTP de telefone), salva hash SHA-256 em `corra_profiles`; recusa se o hash estiver em `corra_banned_phones` |

Erros com códigos estáveis lidos por `lib/functionErrorCode.ts` (já existe): `feature_disabled`, `not_adult`, `verification_required`, `event_full`, `limit_reached`, `blocked`, `content_rejected`, `rate_limited`.

Arquivos de `_shared/corra/`: `limits.ts` (cálculo de janela semanal e decisão), `wordFilter.ts` (lista pt-BR + normalização), `eventRules.ts` (janela de horário, capacidade), `reportSeverity.ts`, `phoneHash.ts`. Cada um ≤200 linhas e com `.test.ts` ao lado.

Banimento (ação do moderador): `status = 'banned'`, hash do telefone em `corra_banned_phones`, eventos futuros do banido `removed`.

## 6. Client

| Arquivo | Papel |
|---|---|
| `lib/corraApi.ts` | `supabase.functions.invoke('corra', { body: { action, ... } })` tipado |
| `lib/corraQueries.ts` | leituras (`corra_events_public`, RPCs) |
| `lib/corraParsers.ts` | parsers de linha → tipos (sem `any`), como `planParsers.ts` |
| `lib/corraPhase.ts` | fase do plano a partir de `user_plans` atual; rótulos pt-BR |
| `lib/corraCity.ts` | normalização de busca |
| `lib/corraCopy.ts` | textos e mapeamento de erro → mensagem |
| `lib/corraShare.ts` | texto para compartilhar com contato de confiança (`Share` do RN) e `Linking.openURL('tel:190')` |
| `hooks/useCorraProfile.ts`, `useCorraEvents.ts`, `useCorraEvent.ts`, `useCorraBoard.ts`, `useCorraInvites.ts`, `useCorraPeople.ts`, `useCorraTrip.ts`, `useCorraReport.ts`, `useCorraBlocks.ts` | acesso a dados, todos curto-circuitados pela flag |
| `components/corra/*` | `EventCard`, `PersonCard`, `PhaseBadge`, `MessageBubble`, `ReportSheet`, `SafetyActions`, `CorraEmptyState`, `ProfilePreview` |

Tokens de `theme/`, ícones lucide (`Users`, `MapPin`, `Calendar`, `Flag`, `Ban`, `Phone`, `Share2`, `Plane`, `MessageCircle`, `Star`, `ShieldCheck`). Nenhum emoji.

## 7. Push

Reaproveitar a function `push` (`supabase/functions/push`), chamada pela function `corra` com header `x-push-secret` (`PUSH_FUNCTION_SECRET`), respeitando as novas colunas de `notification_settings`.

| Evento | Destino | `data.route` |
|---|---|---|
| alguém entrou | criador | `/corra/events/{id}` |
| nova mensagem | participantes não silenciados | `/corra/events/{id}/board` |
| convite recebido / aceito | destinatário / remetente | `/corra/invites/{id}` |
| evento perto (watch) | inscritos na cidade | `/corra/events/{id}` |
| lembrete 2h antes | participantes | `/corra/events/{id}` |
| pós-evento (check-in) | participantes, 1h depois do fim | `/corra/events/{id}/checkin` |

Lembretes 2h antes e pós-evento: `pg_cron` a cada 15 min chama a function `corra` com `action = 'dispatch_reminders'` (autenticada por secret). O handler de toque da notificação no client lê `data.route` (estender o listener atual de `expo-notifications`).

## 8. Segurança e privacidade (resumo técnico)

- 18+ no servidor (`corra_is_adult`), verificação de telefone para criar evento.
- Nenhuma coordenada guardada; nada de `expo-location` no Corra Junto.
- Local exato só para participantes; distância não é exibida (só cidade e bairro).
- Busca de pessoas limitada a 50 por chamada e 30 chamadas/hora (contador em `corra_profiles`).
- Bloqueio é mútuo na leitura (`corra_blocked_between`).
- Mensagens só texto, filtro de palavras, retenção 90 dias.
- Consentimento LGPD próprio (`consent_at`), separado do resto do app; textos legais em `app/legal/` ganham seção do Corra Junto (revisão do advogado).

## 9. Painel de moderação

Sem servidor novo: tela `app/(app)/moderation.tsx`, visível só se `corra_moderators` contém o usuário (RPC `corra_is_moderator`). Fila ordenada por `severity, due_at`, contexto das mensagens, ações "dispensar", "ocultar mensagem", "suspender", "banir", "remover evento". Recurso: o denunciado vê o status em `corra/settings` e pode pedir revisão (`status = 'appealed'`).

## 10. Testes (`node --test`)

Seguem o script `npm test` existente (`lib/**/*.test.ts` e `supabase/functions/**/*.test.ts`).

- `supabase/functions/_shared/corra/limits.test.ts`: janela semanal em `America/Sao_Paulo`, free x premium, borda de domingo/segunda.
- `wordFilter.test.ts`: acentos, maiúsculas, separadores, falso positivo comum.
- `eventRules.test.ts`: janela +2h/+30d, capacidade, limite de eventos futuros.
- `reportSeverity.test.ts`: motivo → severidade.
- `phoneHash.test.ts`: normalização E.164 antes do hash.
- `lib/corraCity.test.ts`, `lib/corraParsers.test.ts`, `lib/corraPhase.test.ts`, `lib/corraCopy.test.ts` (todo código de erro tem mensagem).
- SQL: arquivo `supabase/tests/corra_rls.sql` com cenários (outro usuário não lê `meeting_point`, bloqueado some da lista, menor não ativa, free não manda segundo convite na semana), para rodar com `supabase db query` quando o projeto voltar.

## 11. Fora do escopo desta especificação

Mapa (D9) e eventos só para mulheres (D5). Ambos só entram com decisão explícita.

## 12. Tarefas (ordem de execução)

1. Flag `EXPO_PUBLIC_CORRA_JUNTO_ENABLED` em `lib/featureFlags.ts` e `.env.example`.
2. Script `scripts/ibge-cities.mjs` e seed `supabase/seed/ibge_cities.sql`.
3. Migration: `ibge_cities` + RLS.
4. Migration: `corra_profiles`, `corra_is_adult`, `corra_is_active`, `corra_blocked_between`, `corra_activate`, trigger de status.
5. Migration: `corra_events`, `corra_event_participants`, view `corra_events_public`, `corra_event_detail`, RLS.
6. Migration: `corra_invites`, `corra_messages`, RLS, trigger de confirmação dupla.
7. Migration: `corra_trips`, `corra_ratings`, `corra_blocks`, `corra_city_watch`, `corra_limits`, RLS.
8. Migration: `corra_reports`, `corra_banned_phones`, `corra_moderators`, RPCs de moderação.
9. Migration: colunas novas em `notification_settings`, conquistas sociais e triggers de selo.
10. Migration: `corra_public_profiles`, `corra_delete_my_data`, `corra_purge` + `pg_cron`.
11. `supabase/tests/corra_rls.sql`.
12. `_shared/corra/` (limits, wordFilter, eventRules, reportSeverity, phoneHash) com testes.
13. Function `corra`: `create_event`, `join_event`, `post_message`.
14. Function `corra`: `send_invite`, `report`, `verify_phone`, `dispatch_reminders` + integração com `push`.
15. `lib/corra*` (api, queries, parsers, phase, city, copy, share) com testes.
16. Hooks `useCorra*`.
17. Componentes `components/corra/*`.
18. Aba e layout `corra/`, guarda da flag.
19. Telas: `activate`, `city`, `index`, `settings`.
20. Telas: `events/index`, `events/new`, `events/[id]`, `board`, `checkin`.
21. Telas: `people`, `people/[id]`, `invites/new`, `invites/[id]`, `chat`.
22. Tela `travel`.
23. Roteamento de push por `data.route`.
24. Tela de moderação.
25. Textos legais (conduta, termos, privacidade) com seção do Corra Junto.
26. `npx tsc --noEmit`, `npx eslint .`, `npm test`; QA em dispositivo com flag ligada e desligada.
27. Quando o projeto Supabase voltar: aplicar migrations, rodar `corra_rls.sql`, deploy da function `corra`, secrets `CORRA_JUNTO_ENABLED` e reaproveitar `PUSH_FUNCTION_SECRET`.
