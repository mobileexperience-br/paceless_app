# Assinaturas (RevenueCat)

Como as assinaturas funcionam e o que falta configurar.

Situação em 21/10/2026:

- Migration `create_subscriptions` aplicada no Supabase remoto.
- SDK instalado no app. Chave de teste em `development` e `preview`, chave
  `goog_` em `production` (variáveis do EAS).
- RevenueCat ligado ao Google Play: JSON da conta de serviço salvo, tópico
  Pub/Sub `projects/paceless/topics/Play-Store-Notifications` e notificação de
  teste recebida. As credenciais mostram o aviso "package name not found" até o
  primeiro AAB ser enviado ao Play.
- Edge Function `revenuecat-webhook` escrita, **não publicada**: faltam os
  segredos `REVENUECAT_WEBHOOK_AUTH` e `REVENUECAT_SECRET_KEY` (passos abaixo).
- App Store: sem conta Apple ainda, então nada de iOS foi configurado.
- Preço definido pelo Pedro: R$ 267/ano e R$ 37/mês; freemium de 15 ou 30
  dias (duração a definir). Pagamento pela Hotmart está em discussão e não
  altera o que está aqui.

## Situação em 30/11/2026 (iOS)

### Por que o build 14 fechava no iPhone

O ambiente `preview` do EAS tinha `EXPO_PUBLIC_REVENUECAT_IOS_KEY` com uma
chave da Test Store (`test_`). O RevenueCat encerra de propósito builds de
release (TestFlight e loja) que usam chave de teste. O build 15 saiu sem a
chave e abre normalmente.

Ao apagar a variável do `preview`, o EAS apagou junto a do `development`,
porque as duas eram a mesma variável compartilhada. Ela foi recriada só no
`development`, com o mesmo valor `test_`.

### App Store Connect

- Jonatas virou **Admin** no time da Apple em 30/11. A chave da API
  `42XJBTJ4QX` também tem papel Admin.
- Grupo de assinaturas **Paceless Premium** (id 22646210), criado pela API:

| Produto | Período | Preço Brasil | Nível | Id na Apple |
| --- | --- | --- | --- | --- |
| `paceless_premium_annual` | 1 ano | R$ 269,00 | 1 | 6841081669 |
| `paceless_premium_monthly` | 1 mês | R$ 37,00 | 2 | 6841081670 |

- **Preço anual:** a Apple não tem R$ 267 na tabela do Brasil. O Pedro
  aprovou R$ 269,00 em 30/11; a outra opção era R$ 264,90.
- **Países:** os 175 territórios, com os preços convertidos automaticamente
  pela Apple a partir do preço no Brasil.
- **Período grátis:** nenhum, porque a duração (15 ou 30 dias) ainda não foi
  decidida.
- **Localização pt-BR:** "Premium Anual" e "Premium Mensal".
- **Print para a revisão da Apple:** enviado nas duas assinaturas. São
  réplicas fiéis do paywall em 1290x2796, porque nenhum build tinha o paywall
  ligado; trocar por print real quando houver. Com isso, as duas estão em
  `READY_TO_SUBMIT`. A primeira assinatura precisa ir para revisão junto com
  uma versão do app.
- **App Store Server Notifications:** URL do RevenueCat salva em produção e em
  sandbox (App Information).

### RevenueCat

- App **Paceless (iOS)** (App ID `app914dab034b`, bundle `com.paceless.app`),
  com a In-App Purchase Key `4FF8CLT49J` (credenciais válidas). O arquivo
  `.p8` fica em `~/.secrets/paceless/`; a Apple não deixa baixar de novo.
- Chave pública iOS (`appl_...`) salva em `EXPO_PUBLIC_REVENUECAT_IOS_KEY` no
  ambiente `preview` do EAS. A produção ainda não tem chave iOS.
- Produtos iOS cadastrados e ligados ao entitlement `paceless_pro` e à
  offering `default` (`$rc_monthly` e `$rc_annual`).
- Chave da App Store Connect API (`42XJBTJ4QX`) enviada na seção "App Store
  Connect API" do app iOS, com credenciais válidas. O Vendor number ficou em
  branco: é opcional e só serve para relatórios financeiros.

### Id do entitlement

O código usa o entitlement `premium` (`lib/purchases.ts` e
`supabase/functions/revenuecat-webhook/index.ts`), mas o RevenueCat tinha
`paceless_pro`. Em 30/11 foi criado no RevenueCat o entitlement `premium`, com
os mesmos 5 produtos (Test Store: `monthly`, `yearly`, `lifetime`; iOS:
`paceless_premium_monthly`, `paceless_premium_annual`). O `paceless_pro` foi
mantido. Os produtos iOS aparecem como "Ready to Submit" no RevenueCat.

### Paywall desligado nos builds

O app só mostra os planos quando `EXPO_PUBLIC_PAYWALL_ENABLED=true`
(`lib/featureFlags.ts`). A variável não existe em nenhum ambiente do EAS, então
todos os builds mostram "As assinaturas chegam em breve".

### Pendências

- **Pedro (Apple):** aceitar o contrato Paid Apps e preencher banco e
  impostos. Sem isso, nenhuma compra funciona, nem em sandbox.
- **Pedro (Google):** criar o perfil de pagamentos (merchant account) e
  declarar o trader status até 01/02/2027. Sem o merchant account, o Play
  Console não deixa criar assinaturas.
- **Nós:**
  - ligar o paywall no `preview` e gerar um build para testar compra no
    TestFlight;
  - criar as assinaturas no Google Play quando o merchant account existir.
- **Produção:** antes do primeiro build de produção para iOS, cadastrar a
  chave `appl_` e `EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED` no ambiente de
  produção do EAS.

O passo a passo enviado ao Pedro está em
[lojas/configurar-assinaturas-pedro.md](./lojas/configurar-assinaturas-pedro.md).

## Como funciona

- O app usa `react-native-purchases` (`lib/purchases.ts`). O SDK é configurado
  uma vez, por plataforma, com a chave pública do RevenueCat.
- Sem chave, ou na web, o app entra em estado "não configurado": o paywall
  mostra "Assinaturas indisponíveis no momento" e segue com "Continuar sem
  assinar".
- O paywall é aberto antes do cadastro, então a compra acontece com um usuário
  anônimo do RevenueCat. Quando a pessoa cria conta ou entra, o app chama
  `logIn(user.id)` e o RevenueCat transfere a compra para o id do Supabase.
  No logout, o app chama `logOut()`.
- `isPremium` no app (`hooks/usePremium.ts`) serve só para UI. A fonte da
  verdade é a tabela `public.subscriptions`, alimentada pelo webhook
  `revenuecat-webhook`. Limites free x premium devem ser checados no servidor
  lendo essa tabela.

## Compras só funcionam no build nativo

O RevenueCat precisa do SDK nativo e das lojas. Compras não funcionam na web
nem no Expo Go. Use o development build (`eas build --profile development`) ou
um build de produção, instalado em aparelho ou emulador com conta de teste da
loja (sandbox da App Store, testers de licença do Google Play).

## Passo a passo no RevenueCat

1. Criar o projeto "Paceless" em app.revenuecat.com.
2. Adicionar os apps ao projeto: App Store (bundle `com.paceless.app`) e Play
   Store (package `com.paceless.app`). Conectar as credenciais de cada loja
   conforme o assistente do RevenueCat pede (chave de In-App Purchase da App
   Store Connect; conta de serviço do Google Play).
3. Criar os produtos de assinatura nas lojas (um grupo de assinatura com plano
   anual e mensal) e cadastrá-los em Product catalog > Products.
4. Criar o entitlement `premium` e anexar os dois produtos (anual e mensal).
   O id precisa ser exatamente `premium`.
5. Criar o offering `default`, marcá-lo como Current e adicionar dois
   packages: `$rc_annual` (produto anual) e `$rc_monthly` (produto mensal).
   O paywall lê apenas esses dois packages.
6. Em API keys, copiar as chaves públicas do SDK (uma por plataforma, não a
   chave secreta) e colocar no `.env` e nos segredos do EAS:
   - `EXPO_PUBLIC_REVENUECAT_IOS_KEY` (começa com `appl_`)
   - `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (começa com `goog_`)

## Banco e webhook (Supabase)

1. A migration `supabase/migrations/*_create_subscriptions.sql` já está
   aplicada no remoto.
2. Definir os segredos da função:
   - `REVENUECAT_WEBHOOK_AUTH`: valor secreto escolhido por você, por exemplo
     `Bearer <string-aleatoria-longa>`. Deve ser idêntico ao header que o
     RevenueCat enviar.
   - `REVENUECAT_SECRET_KEY` (opcional, recomendado): chave secreta v1 do
     RevenueCat (`sk_...`). Usada para consultar o RevenueCat quando chega um
     evento `TRANSFER`, que acontece quando a compra anônima é movida para o
     usuário recém-cadastrado. Sem ela, a assinatura desse usuário só aparece
     na tabela no próximo evento (renovação, por exemplo).
3. Publicar a função sem verificação de JWT, pois o RevenueCat não envia JWT do
   Supabase: `supabase functions deploy revenuecat-webhook --no-verify-jwt`.
4. No RevenueCat, em Integrations > Webhooks, criar um webhook com:
   - URL: `https://<project-ref>.supabase.co/functions/v1/revenuecat-webhook`
   - Authorization header value: o mesmo valor de `REVENUECAT_WEBHOOK_AUTH`
   - Ambientes: sandbox e produção
5. Usar "Send test event" para validar. Resposta esperada: 200.

## Tabela `public.subscriptions`

Uma linha por usuário e entitlement: `user_id`, `entitlement`, `is_active`,
`expires_at`, `updated_at`. O usuário só consegue ler a própria linha; apenas a
função (service role) escreve.

## Testando

1. Build de desenvolvimento com as chaves no `.env`.
2. Abrir o paywall: os preços devem vir da loja.
3. Comprar com conta sandbox, criar conta e conferir a linha em
   `public.subscriptions`.
4. Em outro aparelho ou após reinstalar, entrar na conta e usar "Restaurar
   compras".
