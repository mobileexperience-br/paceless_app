# Rejeição Apple — 1.0 (build 16), 02/12/2026

Revisão feita num iPad Air 11" (M3) com iPadOS 27.2.1. Este documento cobre os itens com código ou configuração: 2.1(a) Sign in with Apple, 2.3.10 Google Play e 1.5 URL de suporte.

## 1. Sign in with Apple (2.1a)

### Causa raiz (confirmada)

**O provedor Apple está desligado no Supabase.** O código do app está certo. Quem recusa o login é o backend.

Evidências:

- `GET /v1/projects/twfqvvfpnspbdaytrerm/config/auth` retorna `external_apple_enabled: false`, `external_apple_client_id: null` e nenhum secret.
- Logs de auth de 02/12 às 07:32:04Z e 07:32:41Z, vindos de IPs da Apple (17.64.127.254): `POST /token grant_type=id_token` → `400 provider_disabled: Provider (issuer "https://appleid.apple.com") is not enabled`. Logo depois, às 07:33:02Z, o revisor entrou com `review@paceless.test` por senha.
- Ou seja, o sheet nativo da Apple funcionou: entitlement e capability estão ok, e o app recebeu o `identityToken`. A falha veio só no `signInWithIdToken`.

### Hipóteses ordenadas

1. **Provedor Apple desligado no Supabase.** Confirmada pelos logs.
2. Depois de ligar, falta `com.paceless.app` em `external_apple_client_id`. O fluxo nativo exige o bundle ID como client ID; sem ele o erro vira "audience" inválida. Ainda não acontece só porque o provedor está desligado.
3. Capability SIGN_IN_WITH_APPLE no App ID. Improvável: o sheet nativo abriu e devolveu token. O helper ASC (`asc.js`) não existe mais no scratchpad, então isso não foi checado pela API. Os logs já mostram que o token foi emitido.
4. Problema específico de iPad (apresentação do sheet). Descartado: o token chegou ao backend.

### Código revisado (`lib/platform/socialAuth.ts`, `hooks/useSocialSignIn.ts`)

- Fluxo nativo `expo-apple-authentication`. O nonce bruto vai para o Supabase e o hash SHA-256 vai para a Apple. Está correto.
- `app.json`: `ios.usesAppleSignIn: true` e plugin `expo-apple-authentication`. Está ok.
- Segundo login sem e-mail ou nome: o app só chama `updateUser` quando `fullName` vem preenchido, então não quebra. O e-mail vem dentro do id_token, e o Supabase lida com isso. Nada a mudar.
- Botão aparece só com `Platform.OS === 'ios'`. No iPad ele também é `ios`, então está ok.

### Correção

Configuração no Supabase (Auth > Providers > Apple), **sem build novo**:

- `external_apple_enabled = true`
- `external_apple_client_id = com.paceless.app` (o Services ID web pode entrar junto, separado por vírgula, se houver)
- Secret (JWT da chave .p8) só é necessário para o fluxo OAuth web. No fluxo nativo com id_token, basta o client ID.

Mudar a config de produção depende de aprovação. Isso não foi feito nesta investigação.

Para testar: simulador de iPad com o app instalado do zero. Fazer o login Apple e conferir nos logs `grant_type=id_token` com status 200. Repetir o login para testar o caso sem e-mail.

## 2. Google Play no binário iOS (2.3.10)

Branches com `Platform.OS`/`Platform.select` continuam levando as strings para o bundle iOS. Ocorrências encontradas:

| Arquivo | Texto |
|---|---|
| `lib/platform/socialAuth.ts:38` | "Serviços do Google Play indisponíveis neste aparelho." |
| `app/(app)/(tabs)/profile/account.tsx:70` | "...App Store ou do Google Play." (alerta de excluir conta) |
| `components/SubscriptionDisclosure.tsx:26` | "Google Play > Perfil > Pagamentos e assinaturas > Assinaturas" |
| `lib/links.ts:47` | `https://play.google.com/store/account/subscriptions` (usado em `hooks/useManageSubscription.ts`) |
| `components/devices/HubActions.tsx:48` | Botão "Abrir Play Store" |
| `lib/platform/healthConnectHub.ts:15-16` | `market://details?...` e `https://play.google.com/store/apps/details?...` (importado por `lib/platform/healthHub.ts`) |

"Health Connect" aparece em vários textos (`brandGuides`, `watchCopy`, `HealthHubSection`). Não é o termo citado pela Apple, mas é produto Google. Vale tratar na mesma passada se for barato.

### Plano

- `subscriptionsUnavailableMessage.ts`/`.web.ts` já usa sufixo de plataforma. Seguir o mesmo padrão com `.ios.ts` e `.android.ts`:
  - `lib/storeLinks.android.ts` / `lib/storeLinks.ios.ts`: URL de gerenciar assinatura. Tirar `ANDROID_SUBSCRIPTIONS_URL` de `lib/links.ts`.
  - `lib/platform/subscriptionCopy.{ios,android}.ts`: passos para cancelar (`SubscriptionDisclosure`) e frase do alerta de excluir conta (`account.tsx`).
  - `socialAuth.ts` → separar `socialAuth.android.ts` (Google com mensagem de Play Services) de `socialAuth.ios.ts`. Alternativa mais simples: trocar o texto por um neutro, "Login com Google indisponível neste aparelho.".
  - `healthConnectHub.ts` → renomear para `healthHub` com variantes `.android.ts`/`.ios.ts`, para que o iOS nunca importe esse módulo. Botão "Abrir Play Store" em `HubActions` → texto vindo de módulo `.android`, ou neutro ("Instalar Health Connect"), já que só aparece no Android.
- Verificação: `npx expo export --platform ios --output-dir /tmp/x` e depois `grep -rEi "google play|play store|play\.google|market://" /tmp/x` sem nenhum resultado. Rodar também `npx tsc --noEmit` e `npx eslint .`.
- Precisa de build 17. A correção do item 1 não precisa.

## 3. URL de suporte (1.5)

Trocar no App Store Connect por uma página no ar com contato, por exemplo `https://paceless.pages.dev/suporte/` com contato@mxpbr.com.br. Antes, confirmar que a página existe.

## Status da implementação (fix/apple-review-2)

### 1. Sign in with Apple: aplicado no Supabase (produção)

- Aplicado com `supabase config push` (projeto `twfqvvfpnspbdaytrerm`), usando um `config.toml` mínimo fora do repositório que declarava só `[auth.external.apple]`.
- Mudanças enviadas: `external_apple_enabled = true` (era `false`) e `external_apple_client_id = "com.paceless.app"` (era `null`). Nenhum valor existente foi removido.
- Efeito colateral: a CLI enviou `email_optional = false` junto, que é o padrão do schema. O valor remoto não era retornado pela API antes da mudança.
- Os outros 14 campos remotos não declarados (Google, redirects, site_url, pooler etc.) ficaram intactos.
- Secret do Apple não foi configurado: só é necessário para OAuth web.
- Verificação pendente: login Apple num simulador de iPad com instalação limpa e checagem de `grant_type=id_token` com 200 nos logs.

### 2. Google Play removido do bundle iOS

- `lib/platform/socialAuth.ts`: mensagem de Play Services virou "Login com Google indisponível neste aparelho."
- `account.tsx`, `SubscriptionDisclosure.tsx`, `content/faq.ts`, `content/legal/terms.ts`, `content/legal/privacyRights.ts`: texto neutro ("loja de apps do Android").
- `components/devices/HubActions.tsx`: botão "Abrir Play Store" virou "Abrir loja de apps".
- `lib/links.ts`: removidas as constantes de assinatura. Novo `lib/storeLinks.ts` (App Store) e `lib/storeLinks.android.ts` (Google Play); `useManageSubscription` usa o módulo.
- `lib/platform/healthConnectHub.ts`: URLs de `market://` e play.google saíram para `healthConnectStoreLinks.android.ts`. O default é lista vazia, então o iOS não carrega essas URLs.
- Verificação: `npx expo export --platform ios` e grep por `google play|play store|play.google|market://` no output: zero ocorrências.
- Teste de guarda: `lib/storeTextIos.test.ts` falha se um desses arquivos compartilhados voltar a citar Google Play.
- Health Connect: mantido nos textos (não é o que a Apple apontou). Pode ser limpo depois.

### 3. Página de suporte

- Código: `docs/site/suporte/index.html`, com contato@mxpbr.com.br, FAQ básica e links para `/privacidade/` e `/exclusao-de-conta/`.
- Publicação no Cloudflare Pages (projeto `paceless`): pendente. Veja a seção de pendências.

## Pendências

- Publicado em 2026-12-02 pelo MCP da Cloudflare: `https://paceless.pages.dev/suporte/` responde 200 com o título "Suporte | Paceless" e o contato@mxpbr.com.br.
- Incidente no deploy: a primeira tentativa (deployment `a0bf3989-d164-49bd-91d9-d913d7e71d31`) só enviou `suporte/index.html`. As outras páginas deram 500. Foi feito rollback para o deployment de produção anterior (`109e53ac-4e08-42e2-b760-68ded87519af`), e todas as rotas voltaram a 200. Antes de qualquer novo deploy, é preciso enviar todos os arquivos de `docs/site` no manifesto, não só o novo.
- Atenção: o domínio responde 200 para qualquer caminho (fallback para `index.html`). Um 200 sozinho não prova que a página existe.
- Supabase: `supabase config diff` (somente leitura) mostra `auth.external.apple` sem diferença em relação ao `supabase/config.toml` (`enabled = true`, `client_id = "com.paceless.app"`). Nenhum PATCH foi feito, porque o provedor já está ligado.
- Trocar a Support URL no App Store Connect por `https://paceless.pages.dev/suporte/`, depois da publicação.
- Build 17 com as mudanças de Google Play. Login Apple não depende de build.
- Vídeo do pareamento de hardware (item 3) e resposta à Apple (itens 3 e 4): ainda não enviados.
