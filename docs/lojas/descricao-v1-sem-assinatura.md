# Descrição da versão 1.0 sem assinatura (opção A)

Decisão de 30/11/2026: o Pedro autorizou publicar a versão 1.0 com o paywall desligado
(`EXPO_PUBLIC_PAYWALL_ENABLED` ausente ou diferente de `true`). Nesta versão não há compra dentro do app.
Este texto substitui a descrição de `prompt-cadastro-lojas.md` e da seção 11 de `play-console-respostas.md`
nas duas lojas enquanto o paywall estiver desligado.

## O que o app faz com o paywall desligado (conferido no código)

- Toda conta é `free`: `generate-plan` só gera plano `full` quando há assinatura ativa
  (`supabase/functions/generate-plan/index.ts`, `isPremium`). Sem assinatura, ninguém é `full`.
- O plano gratuito tem as **2 primeiras semanas** de um plano de **8** (`FREE_WEEKS = 2` e `PLAN_WEEKS = 8` em
  `supabase/functions/_shared/plan/tables.ts`). As semanas 3 a 8 aparecem com cadeado.
- Tocar numa semana bloqueada abre a tela de assinatura, que não vende nada e mostra
  "As assinaturas chegam em breve. Por enquanto, aproveite as semanas liberadas do seu plano."
  (`components/paywall/PaywallContent.tsx`).
- O cartão "Desbloqueie o plano completo" e o subtítulo "Disponível no Premium" ficam escondidos
  (`components/plan/WeekList.tsx`, `app/(app)/(tabs)/plan/week/[week].tsx`).
- Corrida com GPS, Corrida livre, histórico, conquistas, Apple Saúde/Health Connect, cinta Bluetooth e Garmin
  não dependem de assinatura.
- Nutrição e musculação abrem um aviso "Em breve" (`app/(app)/nutrition.tsx`, `app/(app)/strength.tsx`).

Por isso o texto **não** diz "gratuito para baixar e usar" sem ressalva: o plano completo de 8 semanas não está
disponível nesta versão. A frase abaixo descreve o que existe sem prometer recurso futuro, porque a Apple
costuma recusar texto de loja que anuncia função "em breve".

## Descrição completa (Apple e Google, texto idêntico)

```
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

O Paceless é gratuito, sem compras no app nesta versão. O plano gratuito inclui as primeiras semanas de treino.

O Paceless não substitui orientação médica. Consulte um profissional de saúde antes de iniciar um programa de exercícios.

Privacidade: não vendemos seus dados e não exibimos anúncios.

Dúvidas ou sugestões: contato@mxpbr.com.br
```

O bloco "GRÁTIS E PREMIUM" saiu inteiro, incluindo as variantes `[GOOGLE | APPLE]`. Sem esse bloco, as duas
lojas usam o mesmo texto.

## Apple

- **Texto promocional (Promotional Text, até 170): continua o mesmo.**
  `Monte seu plano de corrida em minutos e siga treino a treino, no seu ritmo. Compatível com relógios Garmin.`
  Ele não fala de assinatura, então vale para a opção A.
- Subtítulo, palavras-chave, URLs e direitos autorais: sem mudança.
- iPad: a partir desta versão `ios.supportsTablet` é `false` em `app.json`. Os prints de iPad 13" já enviados
  deixam de ser exigidos.
- Instruções para o revisor: o texto atual de `prompt-cadastro-lojas.md` já diz que as assinaturas não estão
  ativas e que a tela de assinatura mostra "As assinaturas chegam em breve". Pode ficar como está.
- Nenhuma assinatura ou compra no app deve ser anexada à versão 1.0.

## Google Play

- **Descrição curta (até 80): continua a mesma.**
  `Plano de corrida guiado, no seu ritmo, com registro de corrida por GPS.`
- Descrição completa: o texto acima.
- A classificação 14+ no Brasil (ClassInd) foi dada "por compras digitais". Sem compras nesta versão ela pode
  ficar como está (mais restritiva não é erro). Refazer o questionário é decisão do Pedro.

## Condições para o texto valer

- A seção "RELÓGIOS GARMIN" e o texto promocional da Apple citam Garmin. O build de produção só mostra o Garmin se
  a variável `EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED=true` existir no ambiente `production` do EAS. Em 30/11/2026
  ela existe no ambiente `preview` e **não** no `production`. Se ela não for criada antes do build, tire a seção
  Garmin da descrição e "Compatível com relógios Garmin." do texto promocional.
- Quando o paywall for ligado, volte para a descrição com o bloco "GRÁTIS E PREMIUM".

## Pontos para o Pedro decidir

- A tela inicial ainda mostra "Continue no Premium / Assine para liberar as próximas semanas do plano." quando o
  usuário termina as 2 semanas gratuitas (`lib/todayView.ts`, `lockedView`). Esse texto não depende do paywall e
  leva para a tela "As assinaturas chegam em breve". O revisor só vê esse texto se a conta de revisão tiver
  passado das semanas gratuitas, mas ele fala de assinatura que não existe nesta versão.
