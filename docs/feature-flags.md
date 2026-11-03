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
