# Paceless: respostas para o "Set up your app" do Play Console

Preparado em 30/11/2026 a partir dos docs (`docs/lojas/google-play.md`, `docs/legal/politica-de-privacidade.md`,
`docs/assinaturas.md`, `docs/integracoes-relogios/`) e conferido no código (`app.json`, `package.json`,
`supabase/migrations`, `supabase/functions`). Os rótulos do console estão em inglês entre parênteses.
Itens marcados **PENDENTE** dependem de uma ação ou decisão antes de enviar.

## Para o Pedro: por que isso fica com você

Essas 11 tarefas ficam em Play Console > Paceless > Painel (Dashboard) > "Configurar o app" (Set up your app).
São **declarações legais da empresa** (PEDRO HENRIQUE ARAUJO DIAS - ME) perante o Google: quem responde
é o dono da conta de desenvolvedor (ou um admin que ele convidar). O Jonatas preparou todas as respostas
abaixo; é só copiar campo a campo. Pontos que só o dono resolve:

- aceitar as declarações e termos (ex.: Data safety, público-alvo, apps de saúde);
- digitar a senha da conta de teste do revisor direto no console (nunca por WhatsApp ou documento);
- decidir os itens PENDENTE marcados como "decisão do Pedro";
- aprovar e enviar a ficha da loja (o anexo "Ficha da loja" no fim deste arquivo) e, no fim, mandar o app para revisão.

Se preferir, você pode dar ao Jonatas acesso de admin em Play Console > Usuários e permissões, mas a
responsabilidade pelas declarações continua sendo da conta.

## O que o código mostra (base das respostas)

| Recurso | Evidência | Efeito nas declarações |
|---|---|---|
| Login e-mail/senha, Google, Apple | Supabase Auth, `@react-native-google-signin/google-signin` | E-mail, nome, ID de usuário |
| Perfil: nome, foto, nascimento, sexo, altura, peso, CPF | `profiles` (migration `20261105000000_profiles_personal_data.sql`), `lib/avatar.ts` | Info pessoal, fotos, info de saúde |
| Onboarding: objetivo, nível, dias | `profiles` | Fitness |
| Nutrição: refeições, metas, anamnese (restrições e condições de saúde) | `20261019210600_nutrition.sql` | Info de saúde |
| GPS durante o treino, com serviço em primeiro plano; sem `ACCESS_BACKGROUND_LOCATION` | `expo-location` (`isAndroidBackgroundLocationEnabled: false`, bloqueada em `blockedPermissions`) | Localização precisa |
| Health Connect: lê ExerciseSession, Distance, HeartRate; grava exercício, distância, FC, rota | `app.json` permissions; `react-native-health-connect` | Fitness, saúde; declaração de permissões Health Connect |
| Cinta BLE de FC | `react-native-ble-plx` (`neverForLocation`) | Saúde (FC) |
| Garmin direto (produção) | `supabase/functions/_shared/watch/garmin.ts`: tipo, início, duração, distância, FC média/máx, nome do aparelho. **Sem rota** (`route: null`). Tokens OAuth criptografados (AES-GCM) só no servidor. Envia treinos do plano ao relógio (Training API) | Fitness, saúde; transferência iniciada pelo usuário |
| Push | `expo-notifications`, tabela de push tokens, FCM via `google-services.json` | IDs do dispositivo |
| Assinatura | `react-native-purchases` (RevenueCat), Google Play Billing | Histórico de compras |
| Atualizações OTA | `expo-updates` (EAS Update recebe IP, versão, plataforma) | Prestador de serviço, nada a declarar como coleta do app além de IDs técnicos |
| Analytics / crash | **Nenhum SDK.** `lib/analytics.ts` só loga em `__DEV__` | Não declarar Analytics nem Crash logs |
| Anúncios / AD_ID | Nenhum SDK de anúncio | Não usa ID de publicidade (PENDENTE confirmar no manifesto do AAB, abaixo) |
| IA | `generate-plan` usa regras fixas, sem chamada a modelo de IA | Nada a declarar |
| Exclusão de conta | Perfil > Minha conta > Excluir conta → Edge Function `delete-account` (apaga usuário, cascata, desconecta relógios; assinante no RevenueCat não é apagado sem `REVENUECAT_SECRET_KEY`) | Exclusão disponível no app |

---

## 1. Política de privacidade (Privacy policy)

- **Privacy policy URL:** `https://twfqvvfpnspbdaytrerm.supabase.co/storage/v1/object/public/public-site/paceless/politica-de-privacidade.pdf`
- Requisitos do Google: pública, sem login, não editável, cita o nome do app/empresa, contato, dados coletados,
  compartilhamento, retenção e exclusão. Atende, **mas** precisa da revisão da seção "Mudanças na política"
  no fim deste documento (Garmin direto) antes de enviar.
- Recomendação: PDF é aceito, mas uma página HTML é mais segura na revisão (o robô do Google às vezes não lê PDF).
  **PENDENTE (opcional):** publicar a mesma política em HTML no mesmo bucket.

## 2. Acesso ao app (App access)

- Pergunta: "All or some functionality in my app is restricted" → **Selecionar** (o app exige login e parte é premium).
- Adicionar instruções (Add instructions):
  - **Name:** Conta de revisão Paceless
  - **Username / Password:** digitados pelo Pedro direto no console. **Não colocar em docs, git ou WhatsApp.**
  - **Any other information required to access your app:**
    > Na primeira tela (fundo com foto e botão "Começar"), NÃO toque em "Começar". Toque no texto
    > "Já tem uma conta? Entrar", no rodapé, e entre com o e-mail e a senha acima (não use Google/Apple).
    > O onboarding e o paywall só aparecem para contas novas; esta conta já tem onboarding concluído, plano
    > ativo e Premium liberado, então o app abre direto na tela Início. Para ver o paywall (preço, período,
    > renovação automática e como cancelar): aba Plano > toque em uma semana ou treino com cadeado; se
    > tudo estiver liberado, o paywall também abre ao criar uma conta nova pelo botão "Começar". O paywall
    > fecha pelo botão "Fechar"/voltar. A localização é pedida ao iniciar um treino e só é usada durante o
    > treino ativo (serviço em primeiro plano com notificação). A câmera só é pedida se o usuário escolher
    > tirar a foto do perfil. Health Connect, cinta Bluetooth e Garmin são opcionais e não são necessários
    > para revisar o app.
  - Marcar "No other information is required" só se o texto acima não couber. Não há 2FA nem OTP.

O que precisa ser criado (**PENDENTE, não criado por este trabalho**):

1. Usuário no Supabase de **produção** com e-mail dedicado (ex.: um alias tipo `review+play@` no domínio da
   empresa), senha forte gerada só para isso, e-mail confirmado.
2. Onboarding concluído e plano gerado (fazer pelo próprio app).
3. Premium ativo sem cobrança: adicionar o e-mail Google do revisor não é possível; usar **entitlement
   promocional no RevenueCat** (Customer > Grant entitlement `premium`, sem expiração ou 1 ano). Alternativa:
   linha manual em `subscriptions`, mas a promocional do RevenueCat é a fonte de verdade e não suja o banco.
4. Opcional: 2 ou 3 treinos reais gravados para o histórico não aparecer vazio.
5. Não usar nenhuma conta pessoal (nem a do Pedro, nem contas de QA) como conta de revisão.

## 3. Anúncios (Ads)

- "Does your app contain ads?" → **No, my app does not contain ads**.

Também em App content > **Advertising ID**: "Does your app use advertising ID?" → **No**.
**PENDENTE:** depois do primeiro AAB de produção, conferir no Play Console (App bundle explorer > Permissions)
que `com.google.android.gms.permission.AD_ID` não aparece. Se aparecer (algum SDK do Google puxa), remover via
`blockedPermissions` ou responder Yes com finalidade apenas de "Analytics"; hoje a resposta correta é No.

## 4. Classificação de conteúdo (Content rating)

- E-mail de contato: `contato@mxpbr.com.br`
- Categoria: **All Other App Types** (não é jogo nem rede social).
- Questionário IARC:

| Pergunta (resumo) | Resposta |
|---|---|
| Violence | No |
| Sexuality | No |
| Language (profanity/crude humor) | No |
| Controlled substances (drugs, alcohol, tobacco) | No |
| Miscellaneous: crude humor, gambling | No |
| Does the app allow users to interact or exchange content with other users? (Users can interact) | **No** (não há chat, feed ou perfil público hoje; o "Corra Junto" é só planejamento) |
| Does the app share the user's current physical location with other users? (Shares location) | **No** (a rota fica só na conta do próprio usuário) |
| Does the app allow users to purchase digital goods? (Digital purchases) | **Yes** (assinatura Premium via Google Play) |
| Does the app contain any unrestricted internet access/web browser? | No |
| Is it a news/educational app primarily? | No |

Resultado esperado: Livre / PEGI 3 / Everyone, com a nota "Compras no app". Se o "Corra Junto" (interação
entre usuários) for lançado, refazer o questionário.

## 5. Público-alvo e conteúdo (Target audience)

- Target age groups: marcar **somente 18 and over**. (Política seção 13 já diz "maiores de 18".)
- "Could your store listing unintentionally appeal to children?" (Appeal to children) → **No**.
- Como 18+ não inclui menores de 13, o app fica fora do programa Families e das regras de "Designed for Families".
- Decisão já registrada nos docs; **PENDENTE (decisão do Pedro)** só se ele quiser aceitar 16-17 anos
  (exigiria revisão da política e mais regras). Recomendação: manter 18+.

## 6. Segurança dos dados (Data safety)

### 6.1 Visão geral (Data collection and security)

| Pergunta | Resposta |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS/TLS para Supabase, RevenueCat, Expo, Garmin) |
| Which of the following methods of account creation does your app support? | **Username and password** + **OAuth** (Sign in with Google, Sign in with Apple) |
| Delete account URL (Add a link that users can use to request that their account and associated data is deleted) | **PENDENTE:** página web pública ainda não existe (ver 6.4) |
| Do you provide a way for users to request that some or all of their data is deleted, without requiring them to delete their account? | **Yes** (remover foto em Perfil; desconectar relógio em Perfil > Relógios/Dispositivos conectados; pedido por e-mail). **PENDENTE:** conferir no build de produção que remover foto e "desconectar e apagar importados" existem (há código em `components/profile/AvatarEditor.tsx` e `profile/watches.tsx`); se não, responder **No** |
| Independent security review | Não marcar (opcional, não feito) |
| UPI / Families / Play badge extras | Não se aplica |

Compartilhamento (shared): **nenhum tipo de dado é "compartilhado"** no sentido do Google:
- Supabase, RevenueCat, Expo, Google FCM atuam como **prestadores de serviço** (service providers) em nome
  do app: isso não conta como compartilhar.
- Envio de treinos do plano para a Garmin e gravação no Health Connect são **transferências iniciadas pelo
  usuário** (ele conecta e autoriza): exceção "user-initiated action", não conta como compartilhar.
- Nada é vendido nem usado para anúncios.

"Ephemeral processing" (processado temporariamente): responder **No** para todos, pois os dados ficam
armazenados no servidor (exceto onde indicado).

### 6.2 Tipos de dados (marcar no console)

Para cada linha: Collected = Yes, Shared = No, Processed ephemerally = No.

| Categoria > Tipo (console) | O que é no Paceless | Required or optional | Purposes (finalidades a marcar) |
|---|---|---|---|
| Location > **Precise location** | GPS durante treino ativo (rota, distância) | **Optional** (sem permissão o treino segue sem GPS) | App functionality |
| Location > **Approximate location** | Declarada junto, pois ACCESS_COARSE_LOCATION está no manifesto e é derivável da rota | Optional | App functionality |
| Personal info > **Name** | Nome do perfil | **Required** | App functionality, Account management |
| Personal info > **Email address** | Login | **Required** | App functionality, Account management |
| Personal info > **User IDs** | ID Supabase, ID enviado ao RevenueCat, ID da conta Garmin (se conectar) | **Required** | App functionality, Account management |
| Personal info > **Other info** | CPF, data de nascimento, sexo | **Optional** | App functionality, Personalization (CPF: Account management) |
| Financial info > **Purchase history** | Status, produto e validade da assinatura (RevenueCat/Play) | **Optional** (só quem assina) | App functionality, Account management |
| Health and fitness > **Health info** | Peso, altura, frequência cardíaca (cinta BLE, Health Connect, Garmin), anamnese (restrições alimentares e condições de saúde), refeições e calorias | **Optional** | App functionality, Personalization |
| Health and fitness > **Fitness info** | Treinos (tipo, data, duração, distância, ritmo, parciais, rota), sensação de esforço, objetivo/nível/dias do onboarding, plano e conquistas, atividades vindas do Health Connect e da Garmin | **Required** (objetivo/nível do onboarding são obrigatórios para gerar o plano) | App functionality, Personalization |
| Photos and videos > **Photos** | Foto de perfil (enviada ao Supabase Storage) | **Optional** | App functionality |
| Device or other IDs > **Device or other IDs** | Token de push (FCM/Expo) e identificador do aparelho; identificadores técnicos do SDK do RevenueCat | **Optional** para push; RevenueCat: required. Marcar **Required** para não subdeclarar | App functionality |

**Não marcar:** Financial info > Payment info / Credit score / Other financial (Google processa o pagamento;
CPF é identificador, não dado financeiro); Messages; Audio; Files and docs; Calendar; Contacts; Web browsing;
App activity (nenhum analytics sai do aparelho, ver `docs/analytics.md`); App info and performance > Crash
logs / Diagnostics (sem SDK de crash); Personal info > Address, Phone, Race and ethnicity, Political or
religious beliefs, Sexual orientation.

Observações:
- "Sexo" (male/female/prefer_not_to_say) vai em Other info, não em Sexual orientation.
- Condições de saúde da anamnese são dado sensível (LGPD art. 11) e devem ficar em Health info.
- Se um dia entrar analytics/crash (PostHog, Sentry etc.), refazer esta seção **antes** do release.

### 6.3 Health Connect (formulário separado em App content > Health Connect permissions)

O console exige justificar cada permissão `android.permission.health.*` declarada no manifesto:

| Permissão | Justificativa (texto curto) |
|---|---|
| READ_EXERCISE | Importar corridas e caminhadas feitas em outros apps/relógios para o histórico e o plano de treino |
| READ_DISTANCE | Mostrar a distância dos treinos importados e atualizar o progresso do plano |
| READ_HEART_RATE | Mostrar a frequência cardíaca dos treinos importados |
| WRITE_EXERCISE | Gravar no Health Connect os treinos registrados no Paceless, se o usuário permitir |
| WRITE_DISTANCE | Gravar a distância desses treinos |
| WRITE_HEART_RATE | Gravar a frequência cardíaca medida pela cinta durante o treino |
| WRITE_EXERCISE_ROUTE | Gravar a rota GPS do treino registrado no Paceless |

Não há leitura em segundo plano nem leitura de histórico antigo declarada (`app.json` não tem
READ_HEALTH_DATA_IN_BACKGROUND, READ_HEALTH_DATA_HISTORY nem READ_EXERCISE_ROUTE). **PENDENTE:** confirmar no
manifesto mesclado do primeiro AAB que nenhuma dessas aparece, e que existe a activity de justificativa de
permissões (intent `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`) e o alias `ViewPermissionUsageActivity`
(Android 14+) abrindo a política. **PENDENTE:** gravar já o vídeo do fluxo Health Connect (Perfil >
Dispositivos conectados > conectar > tela de permissões > treino importado), junto com o vídeo do serviço
de localização; não esperar o console pedir.

Pré-requisito: a política de privacidade precisa dizer que os dados lidos do Health Connect são enviados e
guardados no servidor do Paceless e ter a cláusula de uso limitado (ver "Mudanças na política", itens 11 e 12).

### 6.4 Exclusão de conta e dados

- **No app:** Perfil > Minha conta > Excluir conta. Apaga o usuário no Supabase Auth e todas as tabelas em
  cascata (conferido em produção: todas as FKs de dados do usuário são `ON DELETE CASCADE` para `auth.users`),
  incluindo conexões de relógio e tokens; a revogação no fabricante é tentativa (erro é ignorado). O assinante
  no RevenueCat **não** é apagado hoje (`REVENUECAT_SECRET_KEY` ausente em produção) e, com assinatura ativa,
  a função responde 502 e não exclui a conta: correção de código pendente. Avisa que a assinatura da loja não
  é cancelada junto.
- **Fora do app (obrigatório no Play): PENDENTE.** Criar uma página pública, ex.
  `.../public-site/paceless/exclusao-de-conta.pdf` (publicada) no mesmo bucket da política, com:
  nome do app e da empresa; passo a passo no app (Perfil > Minha conta > Excluir conta); alternativa por e-mail para
  `contato@mxpbr.com.br` a partir do e-mail da conta, com prazo de resposta (15 dias); o que é apagado
  (conta, perfil, foto, treinos, plano, nutrição, dados de relógios, tokens de push); o que fica retido e por
  quanto tempo (registros de compra nas lojas/RevenueCat por prazos fiscais; backups sobrescritos em até 30
  dias); aviso de cancelar a assinatura no Google Play. Colar essa URL no campo "Delete account URL".

### 6.5 Declarações de permissões sensíveis (aparecem depois do primeiro AAB)

- **Foreground service (Localização):** tipo Location; descrição: "o usuário inicia um treino e o app registra
  distância, ritmo e rota até ele finalizar; o serviço para ao finalizar ou descartar o treino". **PENDENTE:**
  vídeo mostrando iniciar treino, notificação persistente, tela bloqueada, finalização.
- **Localização em segundo plano:** não se aplica (permissão bloqueada). Conferir no App bundle explorer.
- **Checklist do manifesto do primeiro AAB (App bundle explorer > Permissions):** sem `AD_ID`; sem
  `ACCESS_BACKGROUND_LOCATION`; com `FOREGROUND_SERVICE` e `FOREGROUND_SERVICE_LOCATION`; `CAMERA` presente e
  esperado (foto de perfil, `expo-image-picker`); sem `RECORD_AUDIO`; permissões `health.*` iguais à tabela 6.3;
  activity de justificativa do Health Connect presente.

## 7. Apps governamentais (Government apps)

- "Is your app developed by or on behalf of a government?" → **No**.

## 8. Recursos financeiros (Financial features)

- Marcar **"My app doesn't provide any financial features"**. A assinatura do próprio app via Google Play
  Billing não é recurso financeiro. O CPF é só identificação, não há empréstimo, pagamento, conta ou cripto.

## 9. Declaração de apps de saúde (Health apps)

- Marcar as categorias (Health features):
  - **Activity and fitness** (registro de corridas, plano de treino, FC durante o exercício) → **Sim**
  - **Nutrition and weight management** (registro de refeições, calorias, macros, metas, peso) → **Sim**
  - Health Connect está coberto pelo formulário do item 6.3.
- **Não marcar:** Medical (diagnóstico, tratamento, dispositivo médico, gestão de doenças), Clinical decision
  support, Period tracking, Sleep management, Stress/mental health, Human subjects research, Healthcare services.
- Se houver pergunta sobre a anamnese: ela só personaliza orientações de nutrição; o app **não** diagnostica,
  trata nem monitora doenças. Recomendado ter no app e na ficha o aviso "não substitui orientação médica"
  (confirmado no código: `lib/healthDisclaimer.ts`, exibido no onboarding e em Perfil > Ajuda).
- Nutrição e musculação estão acessíveis no build (atalhos na tela Início, `components/home/QuickAccess.tsx`),
  por isso a categoria Nutrition and weight management fica marcada mesmo sem citar na ficha.
- Não é dispositivo médico regulado: responder **No** para "Is your app a medical device / regulated by a
  health authority (ANVISA)?".

## 10. Categoria e contato (App category & contact details)

- App or game: **App**
- Category: **Health & Fitness** (Saúde e fitness)
- Tags: Running, Fitness tracking, Workout (até 5 que o console oferecer)
- Email address: **contato@mxpbr.com.br** (público na ficha)
- Phone number: opcional, deixar em branco (**decisão do Pedro**)
- Website: opcional; **PENDENTE** se houver site da MXPBR/Paceless
- External marketing: manter padrão (permitir divulgação pelo Google)

## 11. Ficha da loja (Store listing)

**Fonte única: o anexo "Ficha da loja" no fim deste arquivo** (nome, descrições, tags, imagens). A proposta antiga desta seção foi
descartada (tinha promessas de saúde como "sem lesão"). Não copiar texto de nenhum outro lugar.

---

## Mudanças necessárias na política de privacidade (Garmin direto está no ar)

A política publicada (28/11/2026) ainda trata a conexão direta como futura. Para o Play e para a Garmin,
o texto precisa bater com o app:

1. **Seção 3.3, parágrafo "Hoje, treinos de relógios Garmin, Polar e COROS chegam... será liberada em breve":**
   reescrever para "A conexão direta com a Garmin está disponível. Polar e COROS continuam chegando pelo
   Apple Saúde ou Health Connect, e a conexão direta com elas valerá a partir do lançamento." (**Se** Polar e
   COROS já estiverem ativos em produção, tratá-los igual à Garmin aqui, na seção 7 e no Data safety.)
2. **Tabela 3.3, linha Garmin:** tirar "(quando disponível)" e corrigir os dados recebidos para o que o código
   grava: data, tipo, duração, distância, ritmo calculado, frequência cardíaca média e máxima e nome do
   aparelho. **Tirar "rota" só da linha do relógio** (a integração usa só o resumo da Activity API; `route` é
   sempre nulo). A rota continua citada para corridas gravadas com o GPS do próprio app.
3. **Parágrafo das chaves de acesso:** tirar "Quando a conexão direta estiver disponível"; acrescentar que os
   tokens são guardados criptografados no servidor.
4. **Seção 5 (Dados da Garmin):** tirar "recurso que será liberado em breve" e a frase "Até lá, treinos de
   relógios Garmin chegam pelo Apple Saúde ou pelo Health Connect...".
5. **Seção 4 (usos):** tirar "quando a conexão direta estiver disponível" no envio de treinos ao relógio
   (vale para Garmin).
6. **Seção 7 (terceiros), linha Garmin Ltd.:** tirar "(quando disponível)" e acrescentar "atividades que a
   Garmin nos envia".
7. **Seção 8 (transferência internacional):** Garmin sai do condicional.
8. **Seção 10 (Como exercer):** em "Desconectar relógio", Garmin sem "(quando disponível)".
9. **Seção 11 (permissões):** a linha "Localização" diz "Usada em segundo plano só durante um treino ativo";
   deixar explícito "por serviço em primeiro plano com notificação visível; o app não pede permissão de
   localização em segundo plano", para bater com a declaração do Play.
10. **Exclusão fora do app:** citar a URL da página web de exclusão (6.4) na seção 10.
11. **Seção 7 (terceiros), linha Google LLC, e qualquer trecho que diga "dados de saúde ficam no seu
    aparelho" para o Health Connect:** corrigir. Os treinos, a distância e a frequência cardíaca lidos do
    Health Connect são enviados e guardados no servidor do Paceless (Supabase) para montar o histórico e
    ajustar o plano. (Para o Apple Saúde vale o mesmo se o app importa para o servidor; conferir.)
12. **Nova cláusula de uso limitado (Health Connect):** "Os dados obtidos pelo Health Connect são usados
    apenas para mostrar seu histórico de treinos e ajustar seu plano, conforme as permissões que você
    concedeu. Não vendemos esses dados, não os usamos para publicidade, não os compartilhamos com terceiros
    fora dos prestadores necessários para operar o app e não os usamos para avaliar crédito. O uso segue a
    política de permissões do Health Connect do Google, incluindo os requisitos de uso limitado."
13. **Seção 11 (permissões), linha "Fotos e câmera":** já existe; deixar claro "câmera apenas para tirar a foto
    de perfil, se você escolher".
14. Atualizar a data "Última atualização", regerar o PDF e subir no mesmo caminho do bucket (a URL do console
    continua a mesma). Também atualizar a cópia dentro do app (`content/legal/`) via OTA.

## Resumo dos PENDENTES

| # | Pendência | Quem | Bloqueia? |
|---|---|---|---|
| 1 | Página web pública de exclusão de conta (nome "Paceless", desenvolvedor "PEDRO HENRIQUE ARAUJO DIAS - ME", prazo de 15 dias e retenções idênticos à política) + URL no Data safety | Jonatas (página), Pedro (aprovar) | **Sim**: Data safety não envia sem a URL |
| 2 | Atualizar política (Garmin direto, Health Connect no servidor, uso limitado, câmera) e republicar PDF | Jonatas, Pedro aprova | **Sim** para Health Connect |
| 3 | Conta de revisão + premium promocional no RevenueCat; senha digitada pelo Pedro no console | Jonatas cria, Pedro digita | **Sim** para App access |
| 4 | Checklist do manifesto do primeiro AAB (6.5) | Jonatas | Antes do envio para revisão |
| 5 | Vídeos: serviço de localização em primeiro plano e fluxo Health Connect | Jonatas | Quando o console pedir |
| 6 | Polar/COROS ativos em produção? (secrets das Edge Functions). Se sim, política + Data safety (User IDs) + ficha | Pedro/Jonatas | Não, se ficarem fora da ficha |
| 7 | Confirmar remover foto / desconectar e apagar importados no build de produção (6.1) | Jonatas | Define Yes/No |
| 8 | Refazer capturas 04 e 05 com dados reais e sem Polar/COROS/Apple | Jonatas | Não (3 capturas bastam) |
| 9 | Termos de marca da Garmin para citar na descrição completa | Jonatas | Não |
| 10 | Aprovar nome, textos e imagens da ficha; telefone/site públicos; citar ou não nutrição/musculação | Pedro | Sim para a ficha |
| 11 | Opcional: versão HTML da política | Jonatas | Não |

---

## Anexo: Ficha da loja (Google Play) — Paceless

**Fonte única da ficha.** A seção 11 de `respostas-play-console.md` aponta para cá. Quem aprova e envia
nome, textos e imagens é o Pedro, dono da conta de desenvolvedor (ou um admin que ele convidar): o
conteúdo da ficha é declaração da empresa perante o Google. O Jonatas só preparou.

### Nome do app (máx. 30)
Paceless: Corrida e Treino

### Descrição curta (máx. 80)
Plano de corrida guiado, no seu ritmo, com registro de corrida por GPS.

### Descrição completa (máx. 4000)
O Paceless é um app de corrida para quem quer começar. Você responde algumas perguntas sobre sua rotina e seu nível, e o app monta um plano de corrida semana a semana, no seu ritmo.

PLANO DE CORRIDA GUIADO
- Planos com semanas e treinos definidos, como o "Rumo aos 5 km".
- Cada treino mostra o passo a passo: aquecimento, blocos de corrida e caminhada, repetições, intensidade e duração.
- Acompanhe na tela inicial o plano atual, o progresso da semana e o próximo treino.

CORRIDA COM GPS
- Registre corridas e caminhadas com GPS.
- Use a Corrida livre quando quiser correr fora do plano.

HISTÓRICO E CONQUISTAS
- Suas atividades em um só lugar.
- Totais da semana e desde o início: treinos, quilômetros e tempo.
- Conquistas para celebrar cada marco.

RELÓGIOS GARMIN
- Compatível com relógios Garmin: conecte sua conta Garmin Connect para importar corridas e caminhadas e enviar os treinos do plano para o relógio.

GRÁTIS E PREMIUM
O download e o cadastro são gratuitos. O plano completo e os recursos marcados como Premium exigem a assinatura Paceless Premium (mensal ou anual), cobrada pela Google Play, com preço exibido no app antes da compra. A assinatura é renovada automaticamente e pode ser cancelada a qualquer momento em Google Play > Pagamentos e assinaturas.

O Paceless não substitui orientação médica. Consulte um profissional de saúde antes de iniciar um programa de exercícios.

Privacidade: não vendemos seus dados e não exibimos anúncios.

Dúvidas ou sugestões: contato@mxpbr.com.br

### Categoria
Saúde e fitness (tipo: App)

### Tags (escolher no console, até 5, só da lista fixa do Google)
Preferência: Corrida; Fitness; Treino. Se a lista do console não tiver o termo exato, escolher o mais próximo
oferecido (ex.: "Rastreamento de atividades"). Não dá para digitar tag livre.

### Contato
- E-mail: contato@mxpbr.com.br
- Política de privacidade: https://twfqvvfpnspbdaytrerm.supabase.co/storage/v1/object/public/public-site/paceless/politica-de-privacidade.pdf
- Desenvolvedor: PEDRO HENRIQUE ARAUJO DIAS - ME (CNPJ 34.161.561/0001-94)

### Recursos gráficos (pasta assets/, caminhos absolutos no prompt do navegador)
- Ícone 512x512: icone-512.png (PNG 32 bits com alfa, aceito para ícone)
- Gráfico de recursos 1024x500: feature-graphic.png (RGB, sem alfa; sem marca de terceiros)
- Capturas de telefone para enviar agora (720x1600, RGB sem alfa, app real, conta de QA):
  screenshot-01-inicio, screenshot-02-plano, screenshot-03-treino
- **Não enviar** screenshot-04-atividades (estado vazio) nem screenshot-05-relogios (mostra Polar/COROS,
  "em breve" e Apple Saúde). PENDENTE: refazer as duas com a conta de revisão depois de gravar treinos reais
  e com Polar/COROS fora da tela (ou confirmados em produção); de preferência com barra de status limpa
  (modo demo do Android).

### Decisões tomadas nesta versão (e por quê)
- Garmin saiu da descrição curta e do gráfico: marca de terceiro só na descrição completa, como
  "compatível com", sem logo, para não sugerir endosso. PENDENTE: conferir os termos de marca do Garmin
  Connect Developer Program antes de publicar.
- Polar e COROS saíram da ficha: o código existe, mas não há confirmação de que estão ativos em produção.
- Saíram promessas não comprovadas por captura ou não verificadas no build de produção: tela bloqueada,
  resumo com ritmo/parciais, filtros, Health Connect. Saíram "evoluir com segurança" e "treinador no bolso"
  (promessas de saúde). Podem voltar depois de verificadas e com captura.
- Nutrição e musculação existem no app (atalhos na tela inicial) e continuam declaradas no Data safety e na
  declaração de apps de saúde. Não são citadas na ficha (opcional citar: decisão do Pedro).
