# Status do cadastro nas lojas (30/11/2026)

Preenchido pela LLM do navegador com o roteiro `prompt-cadastro-lojas.md`.

## Apple (App Store Connect)

- **A1, informações do app:** salva. Nome "Paceless: Corrida e Treino", subtítulo "Plano de corrida no seu ritmo",
  categoria Saúde e fitness, sem conteúdo de terceiros. Classificação **9+**, que resulta de "Health or Wellness
  Topics" = Sim e "Contests" = Infrequent. O app não é vendido no Afeganistão e no Marrocos.
- **A2, privacidade:** publicada com 9 tipos. Todos estão vinculados ao usuário, sem rastreamento, incluindo o
  Device ID (IDFV do RevenueCat e token de push).
- **A3, versão 1.0:** salva com os textos e os prints.
  - iPhone 6,3": 8 prints de 1179x2556, de `store/app-store/screenshots-6.3/`.
  - iPad 13": 8 prints de 2064x2752, de `store/app-store/screenshots-ipad/`.
- **A4, informações para a revisão:** salva. Conta `review@paceless.test`, contato do Pedro.
- **A5, Test Information do TestFlight:** salva. O grupo externo "Testadores" tem a Giuliana, com o build 15
  aprovado.
- **Preço e disponibilidade:** grátis, 175 países, que foi o pedido do Pedro.
- **Envio para revisão:** não foi feito. O build 15 é de teste (canal e ambiente preview).

## Google Play

| Seção | Status |
| --- | --- |
| B1 Política de privacidade | Salva, com o PDF. Trocar por HTML |
| B2 Acesso ao app | Salva |
| B3 Anúncios e Advertising ID | Salva (Não / Não) |
| B4 Classificação | Salva: 14+ no Brasil (ClassInd, por compras digitais), Livre no resto |
| B5 Público-alvo | Salva (18+) |
| B6 Segurança dos dados | Salva (11 tipos). URLs de exclusão em PDF; trocar por HTML |
| B7 e B8 | Salvas |
| B9 Apps de saúde | PENDENTE: precisa do formulário do Health Connect (política nova e vídeo) |
| B10 Categoria e contato | Salva |
| B11 Ficha da loja | Rascunho. Falta a declaração de IA (gráfico de recursos e captura 01, por causa da foto `hero-welcome.jpg`, de origem desconhecida) |

Também cobradas pelo Google: as declarações de permissão de localização e de serviço em primeiro plano.

## Pendências

- **Nós:**
  - publicar a política e as páginas de exclusão em HTML e trocar as URLs nas duas lojas;
  - gravar o vídeo do Health Connect e o vídeo de localização;
  - trocar a senha da conta de revisão, que apareceu no chat da LLM, e atualizar a senha nas duas lojas;
  - gerar o build de produção (iOS com paywall, `supportsTablet: false` e chave `appl_` em produção; AAB Android).
- **Pedro:**
  - aprovar a política nova;
  - aceitar o contrato Paid Apps e preencher banco e impostos na Apple;
  - criar o merchant account e declarar o trader status no Google;
  - adicionar o Jonatas como membro na Garmin;
  - confirmar a origem da foto `hero-welcome.jpg`.

## Segunda rodada (30/11/2026, noite)

- **Senha da conta de revisão** trocada (a antiga apareceu no chat da LLM). A nova está atualizada em três
  lugares: Apple (versão 1.0 › App Review Information), Apple (TestFlight › Test Information) e Google (Acesso
  ao app).
- **Páginas em HTML** no Cloudflare Pages (projeto `paceless`, código em `docs/site/`):
  - política: `https://paceless.pages.dev/privacidade/`, já usada na Apple (App Privacy e TestFlight) e no Google;
  - exclusão de conta: `https://paceless.pages.dev/exclusao-de-conta/`;
  - exclusão de dados: `https://paceless.pages.dev/exclusao-de-conta/#excluir-dados`.

  As duas de exclusão estão no Data safety do Google. A política publicada é a versão anterior, a mesma do PDF.
  A versão nova está em `docs/site/_draft/privacidade-v2.html` e espera a aprovação do Pedro.
- **Google › Location permissions:** salva com "Live tracking" e o motivo da localização exata, em inglês. A
  pergunta sobre localização em segundo plano não apareceu, porque o app não pede essa permissão.
- **Google › Foreground service:** escolhido "Other" em "Background location updates". **PENDENTE:** falta o
  vídeo. O formulário só pede o link do vídeo e não deixa salvar sem ele. O roteiro está em
  `prompt-declaracoes-play.md`.
- **Google › Ficha da loja:** continua como rascunho até a declaração de IA (gráfico de recursos e captura 01).
- **Apple › versão 1.0:** o build 15, de teste, aparece associado. Precisa ser trocado pelo build de produção
  antes de qualquer envio. Nada foi enviado para revisão.
- **Apple › usuários:** existe um convite expirado para um e-mail digitado errado
  ("me@theosharke.com"). Fica para o Pedro corrigir ou apagar.

### Pendências atualizadas

- **Nós:**
  - gravar o vídeo do serviço em primeiro plano e o do Health Connect no A12, depois subir no YouTube como não
    listado;
  - fazer a declaração de IA na ficha do Google;
  - gerar os builds de produção.
- **Pedro:**
  - aprovar a política nova;
  - aceitar o contrato Paid Apps e preencher banco e impostos;
  - criar o merchant account e declarar o trader status;
  - adicionar o Jonatas como membro na Garmin;
  - confirmar a origem da foto `hero-welcome.jpg`;
  - corrigir o convite expirado na Apple.

## Rodada de fechamento (30/11/2026)

- **Google › Ficha da loja:** salva, deixou de ser rascunho. A declaração de IA marca o gráfico de recursos e a
  captura de boas-vindas. As capturas foram reordenadas: boas-vindas, plano, início, treino, atividades, relógio,
  objetivo, dias.
- **Google › Contato:** a janela só tem o botão "Save and publish", que o Jonatas autorizou porque o app é
  rascunho e nada vai ao ar. Ficaram contato@mxpbr.com.br e https://mxpbr.com.br. O Painel ainda mostra
  "Categoria e contato" como não concluída; se continuar no dia seguinte, salvar a categoria de novo.
- **Google › Painel:** 9 de 11 tarefas. Faltam "Apps de saúde" (Health Connect) e "Categoria e contato".
  Várias mudanças aguardam envio na Visão geral da publicação, e **nada foi enviado**.
- **Apple › versão 1.0:** o build 15 foi removido e o lançamento ficou **manual**. O TestFlight continua com a
  Giuliana no build 15.
- **Avisos dos consoles:**
  - China continental na Apple (Security Assessment e declaração de IA), que só bloqueia a China;
  - trader status no Google, que fica com o Pedro.
