# Prompt: envio da versão 1.0 para revisão (opção A, sem assinaturas)

Cole tudo abaixo da linha na LLM do navegador **depois** que eu avisar que os builds de produção chegaram nas
lojas.

---

Rodada de envio da versão 1.0 do Paceless para revisão, na App Store Connect e no Google Play Console. O Pedro
(dono das contas) autorizou lançar a 1.0 **sem assinaturas** (opção A). Nesta rodada você **pode enviar para
revisão**, seguindo exatamente estas instruções.

## Regras

1. **Não pare para confirmar cada passo.** Pode salvar e avançar sozinho quando estiver conforme este roteiro.
2. **Pare apenas para:**
   - uploads de arquivo: me dê o caminho absoluto e espere;
   - senhas: eu digito;
   - caixas de termos legais novas, que não estejam previstas aqui;
   - erro ou bloqueio do console que este roteiro não resolva.
3. **Proibido:**
   - mudar preços ou países;
   - enviar ou anexar as assinaturas (in-app purchases) nesta versão;
   - criar release de produção no Google (só teste interno);
   - apagar qualquer coisa;
   - mexer na conta me@theosarkhe.com.
4. Respostas a perguntas novas devem ser fiéis e conservadoras. O Paceless é um app de treino de corrida para
   adultos, grátis nesta versão, sem anúncios, sem IA, sem rede social e sem compras ativas.
5. No final, me entregue uma tabela com tudo o que foi feito e o status de cada loja.

## Texto da descrição (as duas lojas, substitui o anterior)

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

O Paceless não substitui orientação médica. Consulte um profissional de saúde antes de iniciar um programa de exercícios.

Privacidade: não vendemos seus dados e não exibimos anúncios.

Dúvidas ou sugestões: contato@mxpbr.com.br
```

Instrução para o revisor (substitui a anterior nas duas lojas; no Google, os dois idiomas no mesmo campo):

```
Na primeira tela (foto de fundo e botão "Começar"), NÃO toque em "Começar". Toque em "Já tem uma conta? Entrar", no rodapé, e entre com o e-mail e a senha informados (não use Google/Apple). Esta conta já tem o onboarding concluído e um plano ativo, então o app abre direto na tela Início. Esta versão não tem compras: a tela de assinatura mostra "As assinaturas chegam em breve". A localização é pedida ao iniciar um treino e só é usada durante o treino ativo. A câmera só é pedida se o usuário quiser tirar a foto do perfil. Apple Saúde/Health Connect, cinta Bluetooth e Garmin são opcionais e não são necessários para revisar o app. A exclusão de conta fica em Perfil > Minha conta > Excluir conta.
--- English ---
On the first screen (background photo and "Começar" button), DO NOT tap "Começar". Tap "Já tem uma conta? Entrar" at the bottom and sign in with the email and password provided (do not use Google/Apple). This account has already completed onboarding and has an active plan, so the app opens directly on the Home ("Início") screen. This version has no purchases: the subscription screen shows "As assinaturas chegam em breve" (coming soon). Location is requested when starting a workout and is only used during an active workout. The camera is only requested if the user wants to take a profile photo. Apple Health/Health Connect, Bluetooth heart rate strap and Garmin are optional and not required to review the app. Account deletion is in Perfil > Minha conta > Excluir conta (Profile > My account > Delete account).
```

---

# PARTE A: Apple

App Store Connect › Apps › Paceless › iOS App › **1.0 Prepare for Submission**.

1. **Descrição:** substitua pelo texto acima.
2. **Texto promocional:**
   `Monte seu plano de corrida em minutos e siga treino a treino, no seu ritmo. Compatível com relógios Garmin.`
3. **iPad:** o app não é mais compatível com iPad (`supportsTablet: false`). Se a aba "iPad" sumir ou ficar
   opcional, ignore. Se ainda exigir, me avise.
4. **Build:** na seção Build, clique em "+" / "Select a build before you submit your app". Escolha o build de
   **produção mais recente da versão 1.0.0**, com o número **maior que 15**, e não o 15.
   - Se pedir "Export Compliance" (criptografia): **None of the algorithms mentioned above / uses only standard
     encryption exempt**. O app usa só HTTPS.
   - Se o build ainda aparecer "Processing", espere e tente de novo a cada 2 minutos, até 20 minutos.
5. **In-App Purchases and Subscriptions:** **não** adicione nenhuma assinatura a esta versão. Se o console sugerir
   incluir, recuse.
6. **App Review Information:** troque as Notes pela instrução para o revisor acima. O login continua
   `review@paceless.test`, e a senha já está salva. Não mexa nela.
7. **Version Release:** mantenha **Manually release this version**.
8. **Content Rights, Advertising Identifier (IDFA):** se perguntar, **o app não usa IDFA** (No).
9. Salve e clique em **Add for Review** e depois em **Submit for Review** (ou "Submit to App Review").
   - Se aparecer "Paid Applications agreement" ou outro bloqueio de contrato, pare e me avise. Nesta versão sem
     compras isso não deveria bloquear.
   - Confirme que o status mudou para **Waiting for Review**.

# PARTE B: Google

Play Console › app Paceless.

1. **Ficha principal da loja:** substitua a descrição completa pelo texto acima. A descrição curta continua:
   `Plano de corrida guiado, no seu ritmo, com registro de corrida por GPS.` Salve. Se o "Save" pedir a declaração
   de IA de novo, mantenha a mesma: gráfico de recursos e captura de boas-vindas.
2. **Acesso ao app:** edite as instruções e troque o texto pela instrução para o revisor acima, com os dois
   idiomas. Não mexa na senha. Salve.
3. **Teste interno:** Testar e lançar › Teste interno.
   - Se já houver uma release **rascunho** com o AAB da versão 1.0.0 (enviado por mim), abra.
   - Se não houver, pare e me avise. Eu subo o AAB, ou te passo o caminho para upload.
   - Nome da release: `1.0.0 (1)`, ou o sugerido pelo console.
   - Notas da versão (pt-BR): `Primeira versão do Paceless: plano de corrida guiado, registro de treinos com GPS, histórico e conexão com relógios Garmin.`
   - Testadores: se não houver lista, crie a lista "Equipe" com `contato@mxpbr.com.br` e me avise para eu
     acrescentar e-mails.
   - Salve, revise e clique em **Iniciar lançamento para teste interno** (Start rollout to Internal testing). O
     teste interno não passa pela revisão pública.
4. **Declarações pendentes:**
   - **Foreground service:** se eu tiver te passado o link do vídeo do YouTube, cole e salve com "Other" (Background
     location updates). Sem link, deixe pendente.
   - **Apps de saúde:** continua pendente. Não preencha.
5. **Visão geral da publicação:** **não** envie para revisão de produção. Apenas me liste o que está pendente
   para a produção.

## Relatório final

- **Apple:** status da versão (esperado Waiting for Review), número do build anexado e qualquer aviso.
- **Google:** status do teste interno, link de convite dos testadores (Copy link) e pendências para produção.
