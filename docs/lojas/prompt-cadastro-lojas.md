# Prompt: cadastro do Paceless na App Store Connect e no Google Play Console

Cole tudo abaixo da linha na LLM que controla o navegador.

---

Você vai me ajudar a cadastrar o app **Paceless** em duas lojas, neste navegador:

- **Parte A:** App Store Connect (Apple). App "Paceless", Apple ID 6828008435, bundle `com.paceless.app`.
- **Parte B:** Google Play Console (Android). Conta MXPBR, app `com.paceless.app`.

Eu sou admin nas duas contas. O dono das contas é o Pedro (PEDRO HENRIQUE ARAUJO DIAS - ME, CNPJ 34.161.561/0001-94). As declarações são responsabilidade legal da empresa, então **quem confirma sou eu**.

## Regras (valem para tudo)

1. Faça **uma seção por vez**, na ordem abaixo. Antes de cada seção, diga qual é e o que vai preencher.
2. **Antes de clicar em Salvar, Save, Enviar, Submit, Próximo final ou Publicar**, pare. Mostre um resumo do que está na tela e espere eu responder "pode salvar".
3. **Nunca marque sozinho caixas de declaração, termos ou "I acknowledge"/"Eu declaro".** Mostre o texto e espere eu autorizar aquela caixa.
4. **Uploads de arquivo:** você não consegue operar a janela de arquivos. Em cada upload:
   - pare;
   - diga o nome do campo e o **caminho absoluto** do arquivo;
   - espere eu confirmar que enviei.

   Na janela de seleção, eu aperto **Ctrl+L**, colo o caminho e dou Enter. Se forem vários arquivos da mesma pasta, me passe a pasta e a ordem.
5. **Senhas:** nunca digite, leia, copie ou guarde senha. Nos campos de senha, pare e me peça para digitar.
6. Itens **PENDENTE**: não responda. Deixe em branco, anote "PENDENTE: motivo" e siga em frente. No fim, liste todos.
7. Se a tela for diferente do que está aqui (pergunta nova, opção com outro nome, campo que não existe), pare e pergunte. Não invente resposta.
8. **Proibido:**
   - enviar o app para revisão ("Submit for Review" / "Enviar para revisão");
   - criar release ou subir build;
   - mudar preços;
   - convidar ou remover usuários;
   - apagar qualquer coisa.
9. Os rótulos podem aparecer em português ou inglês. Uso os dois.

## Dados gerais (usar nas duas lojas)

| Item | Valor |
|---|---|
| Nome do app | `Paceless: Corrida e Treino` |
| E-mail de contato e suporte | `contato@mxpbr.com.br` |
| Site / URL de suporte / URL de marketing | `https://mxpbr.com.br` |
| Política de privacidade | `https://twfqvvfpnspbdaytrerm.supabase.co/storage/v1/object/public/public-site/paceless/politica-de-privacidade.pdf` |
| Página de exclusão de conta | `https://twfqvvfpnspbdaytrerm.supabase.co/storage/v1/object/public/public-site/paceless/exclusao-de-conta.pdf` |
| Categoria | Saúde e fitness (Health & Fitness) |
| Direitos autorais | `2026 PEDRO HENRIQUE ARAUJO DIAS - ME` |
| Conta para o revisor | e-mail `review@paceless.test`, **senha: eu digito** |

**Descrição completa (as duas lojas; na Apple, troque o trecho entre colchetes conforme indicado):**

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

GRÁTIS E PREMIUM
O download e o cadastro são gratuitos. O plano completo e os recursos marcados como Premium exigem a assinatura Paceless Premium (mensal ou anual), [GOOGLE: cobrada pela Google Play | APPLE: cobrada na sua conta Apple], com preço exibido no app antes da compra. A assinatura é renovada automaticamente e pode ser cancelada a qualquer momento em [GOOGLE: Google Play > Pagamentos e assinaturas | APPLE: Ajustes do iPhone > seu nome > Assinaturas].

O Paceless não substitui orientação médica. Consulte um profissional de saúde antes de iniciar um programa de exercícios.

Privacidade: não vendemos seus dados e não exibimos anúncios.

Dúvidas ou sugestões: contato@mxpbr.com.br
```

**Instruções para o revisor (as duas lojas):**

```
Na primeira tela (foto de fundo e botão "Começar"), NÃO toque em "Começar". Toque em "Já tem uma conta? Entrar", no rodapé, e entre com o e-mail e a senha informados (não use Google/Apple). Esta conta já tem o onboarding concluído e um plano ativo, então o app abre direto na tela Início. As assinaturas ainda não estão ativas nesta versão; a tela de assinatura mostra "As assinaturas chegam em breve". A localização é pedida ao iniciar um treino e só é usada durante o treino ativo. A câmera só é pedida se o usuário quiser tirar a foto do perfil. Apple Saúde/Health Connect, cinta Bluetooth e Garmin são opcionais e não são necessários para revisar o app. A exclusão de conta fica em Perfil > Minha conta > Excluir conta.
```

---

# PARTE A: App Store Connect (Apple)

Acesse https://appstoreconnect.apple.com › Apps › **Paceless**.

### A1. Informações do app (App Information)
- Nome: `Paceless: Corrida e Treino`
- Subtítulo (Subtitle, até 30): `Plano de corrida no seu ritmo`
- Categoria principal: **Saúde e fitness**. Categoria secundária: deixar em branco.
- Direitos de conteúdo (Content Rights): "Não contém, mostra ou acessa conteúdo de terceiros" (Does not contain third-party content).
- Classificação etária (Age Rating): abra o questionário e responda:
  - violência, sexo, nudez, linguagem, drogas, álcool, tabaco, jogos de azar, horror: **Nenhum/Não**;
  - conteúdo gerado por usuário, chat, redes sociais, navegador irrestrito: **Não**;
  - temas médicos ou de tratamento: **Não**;
  - se houver uma pergunta sobre "saúde e bem-estar" ou "fitness", mostre a pergunta e eu decido.

  Mostre a faixa resultante (esperado 4+) e espere minha confirmação.
- Política de privacidade (Privacy Policy URL): a URL dos dados gerais.

### A2. Privacidade do app (App Privacy)
- Abra "App Privacy". Na pergunta "Você ou seus parceiros coletam dados deste app?", responda **Sim**.
- Marque **somente** estes tipos. Para todos: vinculado ao usuário = **Sim**; usado para rastreamento (tracking) = **Não**.

| Tipo | Finalidade |
|---|---|
| Informações de contato > Nome | Funcionalidade do app |
| Informações de contato > Endereço de e-mail | Funcionalidade do app |
| Saúde e fitness > Saúde | Funcionalidade do app |
| Saúde e fitness > Fitness | Funcionalidade do app; Personalização do produto |
| Localização > Localização precisa | Funcionalidade do app |
| Compras > Histórico de compras | Funcionalidade do app |
| Identificadores > ID do usuário | Funcionalidade do app |
| Fotos ou vídeos > Fotos | Funcionalidade do app (foto de perfil, opcional) |

- **Não marcar:**
  - dados financeiros;
  - contatos;
  - conteúdo do usuário além da foto;
  - histórico de navegação ou de busca;
  - dados de uso;
  - diagnósticos;
  - dados sensíveis.
- Identificadores > ID do dispositivo: **marcar**, finalidade Funcionalidade do app. O IDFV vem do RevenueCat e o token de push fica no servidor. Decidido em 30/11/2026.
- Mostre a prévia final ("Preview") e espere eu publicar.

### A3. Página da versão 1.0 (iOS App › 1.0 Prepare for Submission)
- Texto promocional (Promotional Text, até 170): `Monte seu plano de corrida em minutos e siga treino a treino, no seu ritmo. Compatível com relógios Garmin.`
- Descrição: o texto dos dados gerais, na versão APPLE.
- Palavras-chave (Keywords, até 100, sem espaço depois da vírgula):
  `corrida,correr,plano,treino,5km,10km,iniciante,running,caminhada,gps,pace,maratona,garmin,fitness`

  Se passar de 100 caracteres, tire do fim e me mostre.
- URL de suporte: `https://mxpbr.com.br`. URL de marketing: `https://mxpbr.com.br`.
- Versão: `1.0.0`. Direitos autorais: o valor dos dados gerais.

**Capturas do iPhone 6.9" (1290x2796).** Pare e me peça para enviar, nesta ordem, da pasta `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/`:
1. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/01-boas-vindas.png`
2. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/02-plano.png`
3. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/03-inicio.png`
4. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/04-treino.png`
5. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/05-atividades.png`
6. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/06-relogio.png`
7. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/07-objetivo.png`
8. `/mnt/dados/projects/github/paceless_app/store/app-store/screenshots/08-dias.png`

Os arquivos podem ser arrastados juntos. Depois do envio, confira se ficaram nessa ordem.

- **PENDENTE: capturas de iPad 13".** O app está marcado como compatível com iPad e ainda não temos essas imagens. Se a Apple exigir o iPad, anote e siga em frente.
- **Build:** não selecione nenhum build e não envie para revisão.

### A4. Informações para a revisão (App Review Information)
- Login necessário (Sign-in required): **Sim**.
  - Usuário: `review@paceless.test`
  - Senha: **pare e me peça para digitar**.
- Contato: nome `Pedro Henrique Araujo Dias`, e-mail `contato@mxpbr.com.br`. Telefone: **PENDENTE**, pergunte para mim.
- Notas (Notes): as instruções para o revisor dos dados gerais.

### A5. TestFlight › Test Information (para o teste externo)
- Beta App Description: `Paceless monta um plano de corrida semana a semana, no seu ritmo, com registro de corridas por GPS, histórico e conexão com relógios Garmin.`
- Feedback Email: `contato@mxpbr.com.br`
- Marketing URL: `https://mxpbr.com.br`. Privacy Policy URL: a URL dos dados gerais.
- Sign-In Information: usuário `review@paceless.test`, **senha eu digito**. Notas: as instruções para o revisor.
- Contato da revisão beta: o mesmo da A4.
- O texto do "What to Test" do build 15 é este:
  ```
  Teste geral do Paceless: cadastro, criação do plano de treino, registro de corridas com GPS e histórico. A conexão com Garmin (Perfil › Relógios) exige uma conta Garmin e é opcional. Envie feedback pelo TestFlight.
  ```
- Enviar o build 15 para a revisão beta só quando **eu** disser "pode enviar".

---

# PARTE B: Google Play Console (Android)

Acesse https://play.google.com/console › app **Paceless** › Painel › "Configurar seu app" (Set up your app). Faça as tarefas nesta ordem.

### B1. Política de privacidade (Privacy policy)
- URL: a dos dados gerais.

### B2. Acesso ao app (App access)
- Marque: "Todas ou algumas funcionalidades do app são restritas" (All or some functionality is restricted).
- Adicionar instruções (Add instructions):
  - Nome: `Conta de revisão Paceless`
  - Usuário: `review@paceless.test`
  - Senha: **pare e me peça para digitar**.
  - Outras informações: as instruções para o revisor dos dados gerais.
  - Não há 2FA nem código por e-mail.

### B3. Anúncios (Ads)
- Contém anúncios? **Não**.
- Usa o ID de publicidade? **Não**.

### B4. Classificação de conteúdo (Content rating)
- E-mail: `contato@mxpbr.com.br`
- Categoria: **Todos os outros tipos de app** (All Other App Types).
- Responda **Não** para:
  - violência;
  - sexualidade;
  - linguagem;
  - substâncias controladas;
  - jogos de azar;
  - usuários que interagem ou trocam conteúdo;
  - compartilhamento da localização com outros usuários;
  - navegador irrestrito.
- Compras digitais: **Sim**.
- Mostre o resultado (esperado Livre / PEGI 3 com "Compras no app") e espere eu confirmar o envio do questionário.

### B5. Público-alvo (Target audience)
- Faixa etária: **somente 18 anos ou mais**.
- Pode atrair crianças? **Não**.

### B6. Segurança dos dados (Data safety)
- Coleta ou compartilha dados? **Sim**.
- Os dados são criptografados em trânsito? **Sim**.
- Métodos de criação de conta: **Nome de usuário e senha** e **OAuth** (Google, Apple).
- URL de exclusão de conta: a "Página de exclusão de conta" dos dados gerais.
- Permite excluir alguns dados sem excluir a conta? **PENDENTE**, pergunte para mim.
- Compartilhamento com terceiros: **nenhum**. Nada é vendido.
- Tipos de dados. Para todos: **Coletado = Sim**, **Compartilhado = Não**, **Processado temporariamente = Não**.

| Categoria > Tipo | Obrigatório/Opcional | Finalidades |
|---|---|---|
| Local > Local exato | Opcional | Funcionalidade do app |
| Local > Local aproximado | Opcional | Funcionalidade do app |
| Informações pessoais > Nome | Obrigatório | Funcionalidade; Gerenciamento da conta |
| Informações pessoais > E-mail | Obrigatório | Funcionalidade; Gerenciamento da conta |
| Informações pessoais > IDs de usuário | Obrigatório | Funcionalidade; Gerenciamento da conta |
| Informações pessoais > Outras informações (CPF, nascimento, sexo) | Opcional | Funcionalidade; Personalização; Gerenciamento da conta |
| Informações financeiras > Histórico de compras | Opcional | Funcionalidade; Gerenciamento da conta |
| Saúde e fitness > Informações de saúde | Opcional | Funcionalidade; Personalização |
| Saúde e fitness > Informações de condicionamento físico | Obrigatório | Funcionalidade; Personalização |
| Fotos e vídeos > Fotos | Opcional | Funcionalidade do app |
| Dispositivo ou outros IDs | Obrigatório | Funcionalidade do app |

- **Não marcar:**
  - pagamento;
  - crédito;
  - mensagens;
  - áudio;
  - arquivos;
  - agenda;
  - contatos;
  - navegação;
  - atividade no app;
  - falhas;
  - diagnósticos;
  - endereço;
  - telefone;
  - dados sensíveis.
- Mostre a prévia final e espere a minha declaração.

### B7. Apps governamentais
- Feito por ou para um governo? **Não**.

### B8. Recursos financeiros
- Marque "Meu app não oferece recursos financeiros".

### B9. Apps de saúde (Health apps)
- Marque **Atividade e condicionamento físico** e **Nutrição e controle de peso**.
- É dispositivo médico ou regulado pela ANVISA? **Não**.
- **PENDENTE:** o formulário de **permissões do Health Connect**. Ele espera a política de privacidade nova ser publicada e o vídeo de demonstração ser gravado. Não preencha.

### B10. Categoria e contato (App category & contact details)
- Tipo: **App**. Categoria: **Saúde e fitness**.
- Tags: até 5, só da lista do console. Preferência: Corrida, Fitness, Treino. Se não existirem, mostre as opções e eu escolho.
- E-mail: `contato@mxpbr.com.br`. Site: `https://mxpbr.com.br`. Telefone: **PENDENTE**, pergunte para mim.

### B11. Ficha principal da loja (Main store listing, pt-BR)
- Nome: `Paceless: Corrida e Treino`
- Descrição curta (até 80): `Plano de corrida guiado, no seu ritmo, com registro de corrida por GPS.`
- Descrição completa: o texto dos dados gerais, na versão GOOGLE.

**Uploads** (pare em cada um):
- Ícone 512x512: `/mnt/dados/projects/github/paceless_app/store/google-play/icon-512.png`
- Gráfico de recursos 1024x500: `/mnt/dados/projects/github/paceless_app/store/google-play/feature-1024x500.png`
- Capturas de telefone (1080x1920), nesta ordem, da pasta `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/`:
  1. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/01-boas-vindas.png`
  2. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/02-plano.png`
  3. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/03-inicio.png`
  4. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/04-treino.png`
  5. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/05-atividades.png`
  6. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/06-relogio.png`
  7. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/07-objetivo.png`
  8. `/mnt/dados/projects/github/paceless_app/store/google-play/screenshots/08-dias.png`
- Vídeo, tablet e Chromebook: deixe em branco.

---

## Ao terminar

Mostre duas tabelas, uma da Apple (A1 a A5) e uma do Google (B1 a B11). Para cada item, diga se ficou **concluído**, **salvo em rascunho** ou **PENDENTE** (com o motivo). Não envie nada para revisão nem publique.
