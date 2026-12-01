# Feature flags

## EXPO_PUBLIC_PAYWALL_ENABLED (paywall)

- **Estado atual: desligada** (variável ausente ou diferente de `'true'`), em todos os ambientes EAS (development, preview, production).
- **Por quê:** o Pedro ainda está decidindo a ferramenta de pagamento. O RevenueCat não tem produtos cadastrados, então o paywall mostraria "Não foi possível carregar os planos.".
- **Com a flag desligada:**
  - Depois de "Seu plano está pronto", o botão "Continuar" leva direto ao início (sem paywall).
  - Se o paywall for aberto por outro caminho (semana bloqueada, card premium), ele mostra "As assinaturas chegam em breve..." no lugar dos planos.
  - O usuário continua no plano gratuito (2 primeiras semanas liberadas). O limite é do servidor (Edge Function `generate-plan`), a flag não muda isso.
- **Código:** `lib/featureFlags.ts` (`paywallEnabled`).
- **Para religar:** definir `EXPO_PUBLIC_PAYWALL_ENABLED=true` no ambiente EAS e publicar um `eas update` (não precisa de build novo).

## Regras para agentes de QA

- Com a flag desligada, **não registre como bug**: a ausência do paywall no onboarding, a mensagem "As assinaturas chegam em breve" e a falta de planos/preços.
- **Registre como bug:** o paywall aparecendo com erro ("Não foi possível carregar os planos.") enquanto a flag está desligada, ou qualquer tela que trave o usuário no fluxo de pagamento.
- Compra, restauração e liberação de semanas premium **não são testáveis** até a flag ser religada.

## EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED (relógios pela nuvem)

- **Estado atual: desligada** (variável ausente ou diferente de `'true'`), em todos os ambientes EAS.
- **Por quê:** não há credenciais de Garmin, Polar nem COROS, e as Edge Functions `watch-*` ainda não foram deployadas.
- **Com a flag desligada:** a seção de relógios não aparece em Perfil > Dispositivos e relógios (a rota antiga `/profile/watches` só redireciona para lá) e o botão "Enviar para o relógio" não aparece na sessão do plano.
- **Com a flag ligada e sem secrets no servidor:** "Conectar" mostra "Integração não configurada" (resposta 503 `integration_not_configured`).
- **Código:** `lib/watchIntegrations.ts` (`WATCH_INTEGRATIONS_ENABLED`).
- **Para religar:** definir `EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED=true` no ambiente EAS e publicar um `eas update` (sem build novo). Antes, aplicar a migration, cadastrar os secrets e deployar as funções (ver `integracoes-relogios/spec-implementacao.md`).

### Regras para agentes de QA

- Com a flag desligada, **não registre como bug** a ausência da seção de relógios em "Dispositivos e relógios" e do botão de envio.
- Com a flag ligada e sem credenciais, "Integração não configurada" é o comportamento esperado.
