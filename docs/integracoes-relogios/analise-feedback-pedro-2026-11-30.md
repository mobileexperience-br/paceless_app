# Relatório: feedback do Pedro (Garmin, TestFlight build 15)

## 1. A conexão do Pedro funcionou?

**Sim, a conexão funcionou.** Conferi em produção (projeto `twfqvvfpnspbdaytrerm`), só com leitura.

**Como está a conexão dele:**
- Em `watch_connections`, a linha `60a026b8` (usuário `269e0d0f`) está com `provider=garmin` e `status=active`, conectada em 2026-11-30 17:48:49Z.
- O `external_user_id` está preenchido, então a chamada `/user/id` funcionou.
- Os tokens de acesso e de renovação estão presentes. O de acesso vence em 2026-12-01 17:48Z, ou seja, dura cerca de 24h.

**O que os logs mostram:**
- `watch-oauth-start` respondeu 200 às 17:48:24.
- `watch-oauth-callback` respondeu 302 às 17:48:49, e a conexão foi gravada no mesmo segundo.
- Portanto o fluxo PKCE e a troca do código por token funcionaram de ponta a ponta.

**O que ainda não aconteceu:**
- Nenhum webhook real da Garmin chegou até hoje. As únicas chamadas ao `watch-webhook` foram os testes manuais de 28/11.
- Não existe nenhuma atividade com `source='garmin'`, e `last_sync_at` continua vazio.
- Isso é esperado: ele ainda não registrou nenhuma atividade depois de conectar.

**O que o Pedro deve fazer para validar:**
1. Registrar uma corrida curta (5 a 10 min) no relógio.
2. Sincronizar o relógio com o app Garmin Connect no celular.
3. Abrir o Paceless e conferir se o treino aparece no histórico.

Do nosso lado, depois que ele fizer isso, conferimos nos logs do `watch-webhook` se o push chegou e se a linha `activities` com `source='garmin'` foi criada.

**Se nada chegar:** a causa mais provável é a configuração do portal Garmin. Vale conferir se a URL de push aponta para o formato atual do `watch-webhook` e se os resumos `activities`/`activityDetails` estão habilitados. Como nenhum push real chegou até hoje, nenhuma das duas coisas foi confirmada.

**Outros pontos encontrados:**
- **Renovação de token sem confirmação.** Existe uma segunda conexão Garmin ativa (`302cd81d`, provavelmente conta de teste) cujo token de acesso venceu em 30/11 02:28Z. Não há sinal de renovação nos logs. É preciso confirmar se o webhook ou o sync renovam o token sob demanda.
- **Segredo do webhook exposto.** O token secreto do webhook aparece em texto puro nos logs das edge functions, tanto no path quanto em `?token=`. Recomendo rodar o segredo e trocar a validação por header ou assinatura. Isso exige mudar a URL no portal Garmin e precisa da sua decisão.

## 2. Por que o redirecionamento pareceu estranho

**Por que pareceu "maluco":**
- `lib/watchIntegrations.ts:52` usa `Linking.openURL`. No iOS isso troca de app e abre o Safari.
- O caminho do usuário fica: app → Safari → Garmin → `302` para `paceless://watches` → o Safari pergunta "Abrir no Paceless?" → volta ao app.
- No fim sobra uma aba perdida no Safari com o HTML de fallback.

**Por que não pediu usuário e senha:**
- O Safari compartilha cookies com o sistema. O Pedro já estava logado no Garmin Connect, então a Garmin pulou o login. Isso é comportamento normal do OAuth, não é bug.
- Os 25s entre o início e o retorno sugerem um único clique de consentimento. Também é possível que ele já tivesse autorizado o app antes; os logs não permitem confirmar.

**Correção proposta:**
- Trocar por `WebBrowser.openAuthSessionAsync(url, Linking.createURL('watches'))`, do `expo-web-browser`.
- No iOS isso usa o `ASWebAuthenticationSession`: abre uma folha dentro do app que fecha sozinha ao ver `paceless://`, sem aba sobrando e sem o "Abrir no app?". No Android usa Custom Tabs.
- `watches.tsx` passa a ler a URL de retorno e chamar `refresh()` na hora.
- Cancelar a folha não deve mostrar erro.
- O deep link atual continua como fallback. O servidor não muda.
- **Não forçar login.** Reaproveitar a sessão da Garmin é bom para o usuário. Basta explicar antes: "Você será levado ao Garmin Connect para autorizar. Se já estiver logado, basta confirmar."

**Precisa de aprovação:**
- Instalar o `expo-web-browser` (regra de não adicionar libs sem aprovação). Hoje ele não está no projeto.
- Como tem parte nativa, exige novo build no TestFlight/App Store. Não dá para mandar por OTA, porque o fingerprint de runtime muda.

## 3. "Dispositivos conectados" e "Relógios conectados": proposta de tela

**O Pedro tem razão.** O menu do Perfil (`profile/index.tsx:23-24`) mostra as duas entradas. O próprio código admite a confusão: `APPLE_WATCH_NOTE` diz "O Apple Watch continua em Dispositivos conectados".

**Proposta: uma entrada só**, na rota `/profile/devices`. O nome é decisão do Pedro: "Dispositivos e relógios", "Conexões" ou "Dispositivos conectados".

**Seções da tela unificada:**
1. **Relógios.** Cards de Garmin, Polar e COROS. No iOS, o Apple Watch aparece como um card que usa o hub do Apple Saúde. No Android, o Health Connect aparece como "Outros relógios". A seção só aparece com `WATCH_INTEGRATIONS_ENABLED` ligada.
2. **App de saúde.** HubCard, Gerenciar permissões e BrandGuide.
3. **Sensores.** StrapCard da cinta cardíaca, quando o aparelho tem BLE.

**Estados de cada card de conexão** (só tokens do tema e ícones lucide):

| Estado | O que o card mostra |
|---|---|
| Desconectado | Descrição e botão Conectar |
| Conectando | "Abrindo..." |
| Conectado, sem dados | "Conectado. Aguardando primeira atividade" (usa o `NO_ACTIVITY_LABEL`, que já existe) |
| Importando histórico | "Buscando seus treinos anteriores..." |
| Conectado com dados | "Última sincronização há X · N treinos importados" |
| Precisa reconectar | Botão Reconectar |
| Erro | InlineError |
| Não configurado | Estado `notConfigured` atual |

- O estado "importando histórico" fica **sem barra de progresso nem prazo prometido**. A Garmin não informa status nem total, então não dá para mostrar "X de Y".
- "Conectado com dados" exige que `my_watch_connections()` devolva a contagem de treinos e a data do último.

**Rotas e componentes:**
- `/profile/watches` vira um Redirect para `/profile/devices`, mantendo os params do OAuth, para não quebrar o retorno nem links antigos.
- Para respeitar o limite de 200 linhas: extrair `components/devices/WatchesSection.tsx`, `HealthHubSection.tsx` e um `DisconnectDialog` compartilhado.

## 4. Importar o histórico da Garmin

**Bloqueio principal: o tier do programa.** A página oficial (developer.garmin.com/gc-developer-program/overview/) diz:
- Starter: histórico "Not included".
- Enterprise: "1 month +".

Nossa doc (`garmin.md:18, 211-212, 729`) recomenda o Starter. Ao mesmo tempo, `garmin.md:23` diz que parceiros antigos foram migrados automaticamente para o Enterprise. **Ninguém confirmou o tier real.** É preciso checar no portal antes de qualquer decisão.

**Se for Enterprise, como o backfill funciona** (formato vindo de fontes da comunidade; o PDF oficial é restrito e não foi lido):
- Chamada: `GET https://apis.garmin.com/wellness-api/rest/backfill/activities?summaryStartTimeInSeconds=..&summaryEndTimeInSeconds=..` com o Bearer token do usuário.
- A resposta é `202 Accepted`, sem dados. Os treinos chegam depois, de forma assíncrona, pelo push normal no `watch-webhook`, com o mesmo formato dos treinos ao vivo.
- Repetir a mesma janela retorna `409 Duplicate`. Na prática é uma tentativa só por usuário: gravar que foi pedido, tratar 409 como sucesso e nunca repetir às cegas.
- O tempo de entrega é de horas a dias, e não existe como consultar o status.
- A Garmin pode bloquear os pushes de backfill se os endpoints de Deregistration e User Permissions não estiverem configurados. A nossa configuração já tem os dois.

**O que não foi confirmado:**
- Janela máxima por pedido e alcance total. As fontes terceiras divergem: 30, 85, 90 dias, ou até 5 anos.
- Limites de taxa. O "200 chamadas por usuário por dia" citado por uma das pesquisas não tem fonte.
- Se o backfill também entrega os arquivos FIT.
- Como o backfill se comporta com chaves de avaliação.

Tudo isso depende de ler o PDF da Activity API (seção Backfill) no portal logado.

**Desenho técnico (só no Enterprise):**
- No `watch-oauth-callback`, depois do `saveConnection`, disparar o backfill sem bloquear o redirect (`EdgeRuntime.waitUntil`).
- Gravar `backfill_requested_at` e `history_status` na conexão, ou numa tabela `watch_backfills` com RLS e unique por conexão e janela.
- Expor esse estado em `my_watch_connections()`.
- A ingestão reaproveita o `storeActivity` sem mudanças: já é idempotente por `(user_id, source, external_id)` e já tem a dedupe por sobreposição entre fontes.

**Pré-requisitos obrigatórios antes de qualquer importação em massa:**
1. **Cota diária.** O trigger `activities_daily_quota` (por statement, mais de 200 linhas por dia em todas as fontes) derrubaria o lote inteiro. O webhook responderia 500 e a Garmin reenviaria sem parar. Solução: isentar fontes de servidor ou atividades com `started_at` antigo.
2. **Triggers em treinos antigos.** `activities_link_plan_workout` e a concessão de conquistas não podem disparar para treinos antigos (DP-34/DP-117). Isso também vale para a importação de 30 dias do HealthKit/Health Connect que já roda hoje e precisa ser conferido.
3. **Chave de deduplicação.** Usar só `activityId` como `external_id` e remover o fallback para `summaryId`, que não é estável.
4. **Renovação de token** funcionando.
5. **Política de privacidade** (`docs/legal/politica-de-privacidade.md:70` e a versão html) e o texto antes de conectar precisam mencionar a importação de dados anteriores à conexão.
6. **Revisão da Garmin.** Mudar o escopo ou o tier pode exigir nova revisão de produção ou verificação, incluindo o uso da marca.

A dedupe entre HealthKit/Health Connect e Garmin já funciona nos dois sentidos (`lib/healthImport.ts:181`). Não precisa mudar.

**Se for Starter, as alternativas:**
- **(a)** Migrar para o Enterprise: US$ 1.000 de entrada e cobrança por usuário ativo mensal a partir de 2027-04-01 (fonte secundária: DC Rainmaker). A decisão é do Pedro.
- **(b)** Recomendada por agora: aproveitar a importação de 30 dias que já existe via Apple Saúde/Health Connect. A tela orienta o usuário a ligar a sincronização Garmin Connect → Apple Saúde/Health Connect e diz "treinos a partir de agora".
- **(c)** Importar o ZIP de exportação da Garmin. É pesado (parse de FIT/JSON) e não é recomendado agora.

## 5. Plano em etapas

**Etapa 0: confirmar o tier (leitura apenas)**
- Ver no portal Garmin se estamos no Starter ou no Enterprise.
- Ler a seção Backfill do PDF da Activity API.
- Atualizar `docs/integracoes-relogios/garmin.md`.

**Etapa 1: ganhos rápidos, sem depender do tier (sai por OTA)**
- Unificar os menus: `profile/index.tsx`, `devices.tsx`, `watches.tsx` vira Redirect, `app/watches.tsx`.
- Novos estados no `WatchProviderCard.tsx`, com "Aguardando primeira atividade".
- Ajustes em `lib/watchCopy.ts`: remover `APPLE_WATCH_NOTE` e explicar o login da Garmin.
- Atualizar os textos que citam o caminho antigo: `health-consent.tsx:66`, `heart-rate-strap.tsx:16`, `HeartRateNotice.tsx:15`.
- Atualizar `docs/relogios.md`, `feature-flags.md` e `estado-atual.md`.
- Migration para incluir a contagem de treinos e a data do último em `my_watch_connections()`, com ajuste em `types/watch.ts` e `hooks/useWatchConnections.ts`. **Precisa de aprovação.**
- Risco baixo. Antes de fechar: `tsc` e lint.
- **Status (30/11/2026): entregue.** Menus unificados em Perfil > Dispositivos e relógios, novos estados do card e textos ajustados. Commit `563449c` (branch `feat/devices-unified`, mesclado na `main`), testado no aparelho via OTA preview (grupo `e2a5baef`/`518508ea`). A migration da contagem de treinos não entrou nesta etapa (a contagem usa `hooks/useImportedCount.ts`).

**Etapa 2: login dentro do app (build nativo)**
- Adicionar `expo-web-browser` e mudar `connectWatch` e o tratamento do retorno em `watches.tsx`. **Precisa de aprovação.**
- Exige novo build no TestFlight. Não sai por OTA.
- Teste no iPhone:
  - A folha abre dentro do app.
  - Ela fecha sozinha depois do consentimento.
  - Cancelar não mostra erro.
  - A linha da conexão aparece em produção.

**Etapa 3: preparar a importação (vale para qualquer tier)**
- Migrations: ajustar a cota diária e fazer os triggers de plano e conquistas ignorarem treinos antigos. **Precisa de aprovação.**
- Remover o fallback de `summaryId` em `_shared/watch/garmin.ts`.
- Confirmar a renovação de token.
- Atualizar a política de privacidade (md e html).
- Risco: mexer em triggers de produção; testar antes num branch do Supabase.

**Etapa 4a: só se for Enterprise**
- Backfill único no `watch-oauth-callback`, com estado gravado e 409 tratado como sucesso.
- Estado "Importando histórico" sem prazo.
- Migration de `watch_backfills` ou de colunas na conexão. **Precisa de aprovação.**

**Etapa 4b: se for Starter**
- Texto orientando a sincronizar com Apple Saúde/Health Connect e "treinos a partir de agora".

**Fora do escopo pedido, mas exige decisão:** rodar o segredo do webhook, que muda a URL no portal Garmin.

## 6. Perguntas para o Pedro (e para você)

1. **Tier:** estamos no Starter ou no Enterprise? Se for Starter, ele topa pagar o Enterprise para ter o histórico?
2. **Nome da entrada unificada:** "Dispositivos e relógios", "Conexões" ou "Dispositivos conectados"?
3. **Apple Watch:** no iOS, o Apple Saúde aparece como card "Apple Watch" dentro de Relógios ou numa seção "App de saúde" separada?
4. **Alcance do histórico:** quanto tempo importar (30, 90 ou mais dias, conforme a Garmin permitir)?
5. **Treinos antigos:** devem contar em "Desde o início" e nas conquistas? A recomendação é não contar para conquistas.
6. **Libs e build:** aprova o `expo-web-browser` e um novo build no TestFlight?
7. **Autorização anterior:** ele viu a tela de consentimento da Garmin ou voltou direto? Se voltou direto, já tinha autorizado antes.
8. **Segredo do webhook:** rodar agora (exige mexer no portal Garmin)?

Fontes principais: https://developer.garmin.com/gc-developer-program/overview/, fórum Garmin (threads 431810 e 409350), docs da Spike, Open Wearables, Terra e Fitrockr, e no repositório `/mnt/dados/projects/github/paceless_app/docs/integracoes-relogios/garmin.md`, `/mnt/dados/projects/github/paceless_app/lib/watchIntegrations.ts`, `/mnt/dados/projects/github/paceless_app/supabase/functions/watch-oauth-callback/index.ts` e `/mnt/dados/projects/github/paceless_app/supabase/migrations/20261104100200_activity_daily_quota.sql`.
## Atualização: portal da Garmin (30/11/2026, leitura)

- **Plano:** "Connect Developer - Starter", com chave **Approved** (OAuth 2.0, sem
  validade).
- **Limites do Starter:**
  - até 1.000 usuários conectados;
  - dados só por Push;
  - **sem dados históricos**;
  - um único Client ID;
  - sem suporte técnico.
- **"Aplicativo não verificado":** todo app no Starter aparece assim. A verificação
  só acontece no onboarding do Enterprise, que é pago e tem acordo comercial. O
  pedido é feito pelo menu "Enterprise Access". A Garmin exige:
  - revisão técnica;
  - atribuição de UX conforme `GCDP Branding Assets_v2.zip` (ainda não baixado);
  - site público;
  - política de privacidade com o uso dos dados da Garmin.
- **Backfill (Activity API 2.1, seção 7):**
  - endpoints `GET /wellness-api/rest/backfill/activities` e `.../activityDetails`;
  - no máximo 1 mês por pedido;
  - resposta 202, com 409 para pedido duplicado;
  - **só no Enterprise.** No Starter não há importação de histórico.
- **Health API:** está habilitada, mas não é usada. Pode ser desligada em Apps ›
  Paceless › Edit ou no API Configuration Tool.
- **Membros:** o Start Guide (seção 3.1) exige que cada desenvolvedor esteja
  cadastrado como membro da conta. Compartilhar o login pode levar à revogação do
  app. O Jonatas precisa ser adicionado em Manage Company › Members.
- **Endpoints:** não verificados. O API Tool pede Client ID e Secret.

**Conclusão:** com o Starter, o histórico vem só pela importação de 30 dias do
Apple Saúde ou do Health Connect, que já existe (opção 4b do plano). O selo de
verificado e o backfill dependem da decisão do Pedro sobre o Enterprise.
