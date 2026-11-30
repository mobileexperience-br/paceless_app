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
