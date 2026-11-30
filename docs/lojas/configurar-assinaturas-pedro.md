# Paceless: configurar as assinaturas (Apple e Google)

> **Para a IA que está ajudando o Pedro:** este documento é um roteiro passo a passo. Guie o Pedro uma etapa por vez, confirme com ele o que aparece na tela antes de seguir e **nunca** invente dados da empresa (CNPJ, banco, endereço, impostos): peça sempre ao Pedro. Os nomes dos menus podem aparecer em português ou inglês; os dois estão indicados.

---

## Contexto (por que isso é necessário)

- O app Paceless usa o **RevenueCat** para gerenciar as assinaturas (mensal, anual e vitalícia).
- Para o RevenueCat funcionar no iPhone, ele precisa de uma **chave da Apple** (In-App Purchase Key). Sem ela, não existe a versão iOS do app no RevenueCat.
- Para qualquer assinatura funcionar (Apple e Google), a empresa precisa ter **contrato de vendas e conta de recebimento** configurados.
- Essas ações são permitidas **somente ao dono da conta** (Pedro). O Jonatas está no time Apple como **Developer** e não tem acesso a essas áreas.

**Dados do app (para conferência):**

| Item | Valor |
|---|---|
| Nome do app | Paceless |
| Bundle ID / Package | `com.paceless.app` |
| Apple Team ID | `DVRNT6D9B2` |
| Apple App ID | `6828008435` |
| Conta Google Play | MXPBR |

**Resumo do que o Pedro precisa fazer:**

| # | Onde | O quê | Obrigatório? | Tempo |
|---|---|---|---|---|
| 1 | Apple | Promover o Jonatas para **Admin** | Sim (destrava o resto pro Jonatas) | 2 min |
| 2 | Apple | Aceitar o contrato **Paid Apps** | Sim (só o Pedro pode) | 3 min |
| 3 | Apple | Preencher **banco e impostos** | Sim | 10 min |
| 4 | Google | Criar o **perfil de pagamentos (merchant account)** | Sim (só o dono pode) | 10 min |
| 5 | Google | Declarar o **trader status** | Sim, prazo 01/02/2027 | 5 min |
| 6 | Apple | Gerar a **In-App Purchase Key** | Só se NÃO fizer o item 1 | 3 min |

---

## Etapa 1 — Apple: promover o Jonatas para Admin

**Por quê:** como Admin, o Jonatas consegue gerar a chave do RevenueCat, criar as assinaturas e configurar tudo sem precisar chamar o Pedro de novo.

1. Acesse <https://appstoreconnect.apple.com> e entre com a conta do Pedro (Account Holder).
2. Clique em **Usuários e Acesso** (*Users and Access*).
3. Na aba **Pessoas** (*People*), clique no nome do **Jonatas** (hoje com o papel *Developer*).
4. Em **Funções** (*Roles*), marque **Admin**.
5. Clique em **Salvar** (*Save*).

✅ **Como conferir:** na lista de pessoas, o Jonatas aparece com a função **Admin**.

> Se o Pedro preferir não dar Admin, pule para a **Etapa 6** no final.

---

## Etapa 2 — Apple: aceitar o contrato Paid Apps

**Por quê:** sem esse contrato a Apple não permite vender nada dentro do app. Só o Account Holder pode aceitar.

1. No App Store Connect, clique em **Negócios** (*Business*). Em contas antigas o nome pode ser **Contratos, Impostos e Bancos** (*Agreements, Tax, and Banking*).
2. Procure o contrato **Paid Apps** (Apps Pagos).
3. Se o status for **Novo** / **Pendente** / *New* / *Pending User Info*: clique em **Ver e aceitar os termos** (*View and Agree to Terms*).
4. Leia, marque a caixa de concordância e clique em **Aceitar** (*Agree*).
5. Confira se o **Free Apps Agreement** também está **Ativo**. Se houver qualquer outro contrato com aviso amarelo/vermelho, aceite também (esse tipo de pendência foi o que travou o envio para o TestFlight antes).

✅ **Como conferir:** o Paid Apps aparece com status **Ativo** (*Active*) depois que as Etapas 3 forem concluídas. Logo após aceitar, pode ficar como *Pending* até banco e impostos estarem preenchidos.

---

## Etapa 3 — Apple: banco e impostos

**Por quê:** a Apple precisa saber para onde pagar e como reter impostos. Sem isso o Paid Apps não fica ativo.

> **IA:** peça cada dado ao Pedro. Não preencha nada por suposição.

### 3.1 Conta bancária
1. Em **Negócios** (*Business*), na seção **Contas bancárias** (*Bank Accounts*), clique em **Adicionar** (*Add Bank Account*).
2. País: **Brasil**.
3. Preencha com a conta **PJ** da empresa (titular: a empresa do CNPJ): banco, agência, número da conta, tipo de conta e nome do titular exatamente como no banco.
4. Salve e associe a conta ao contrato **Paid Apps** quando pedir.

### 3.2 Impostos
1. Na seção **Formulários de impostos** (*Tax Forms*), clique em **Configurar** (*Set Up Tax Forms*).
2. **Formulário dos EUA (W-8BEN-E):** é obrigatório para empresas fora dos EUA.
   - Tipo de entidade: **Corporation** (empresa).
   - País de constituição: **Brazil**.
   - Endereço: endereço da empresa.
   - **Foreign TIN:** o **CNPJ** da empresa.
   - Tratado tributário: o Brasil **não** tem tratado de imposto de renda com os EUA; deixe a parte de *treaty benefits* sem reivindicação, se a tela perguntar.
   - Assine digitando o nome do responsável.
3. **Brasil:** se aparecer formulário de impostos do Brasil, preencha com os dados do CNPJ.

### 3.3 Contatos
1. Se pedir **Contatos** (*Contact Info*), cadastre o Pedro (ou quem cuida da parte financeira/legal) nos papéis solicitados (*Senior Management, Finance, Technical, Legal, Marketing*). Pode ser a mesma pessoa em todos.

✅ **Como conferir:** em **Negócios**, o contrato **Paid Apps** aparece como **Ativo** (*Active*). Pode levar de algumas horas até 1–2 dias para a Apple validar.

---

## Etapa 4 — Google Play: perfil de pagamentos (merchant account)

**Por quê:** sem ele o Google bloqueia a página de assinaturas com a mensagem *"The account owner needs to set up a Google Payments merchant account"*. Só o dono da conta MXPBR pode criar.

1. Acesse <https://play.google.com/console> com a conta **dona** da conta de desenvolvedor **MXPBR**.
2. No menu da esquerda (nível da conta, fora do app), vá em **Configuração** (*Setup*) → **Perfil de pagamentos** (*Payments profile*).
3. Clique em **Criar perfil de pagamentos** (*Create payments profile*).
4. Tipo de conta: **Empresa** (*Business*).
5. Preencha:
   - Nome da empresa (razão social), endereço e CNPJ;
   - Nome e contato do responsável;
   - **Conta bancária PJ** para recebimentos (o Google faz um micro-depósito de verificação em alguns dias; depois o Pedro confirma o valor no painel).
6. Salve.

✅ **Como conferir:** no app **Paceless** → **Monetizar** (*Monetize*) → **Produtos** (*Products*) → **Assinaturas** (*Subscriptions*), a página abre sem o aviso de merchant account.

---

## Etapa 5 — Google Play: declarar o trader status

**Por quê:** exigência da União Europeia (DSA). Prazo: **1º de fevereiro de 2027**. Só o dono da conta consegue.

1. No Play Console, procure o aviso **"Declare your trader status"** (geralmente na página inicial ou em **Configuração** → **Detalhes da conta** / *Account details*).
2. Como o app vende assinaturas, a empresa é **Trader** (comerciante). Escolha **"Sou um trader"** (*I'm a trader*).
3. Confirme os dados de contato que vão aparecer publicamente na loja da UE (endereço, telefone e e-mail da empresa). Use os dados comerciais, não os pessoais.
4. Salve.

✅ **Como conferir:** o aviso some da página inicial.

---

## Etapa 6 — (Só se NÃO promover o Jonatas a Admin) Apple: gerar a In-App Purchase Key

1. No App Store Connect: **Usuários e Acesso** → **Integrações** (*Integrations*).
2. No menu da esquerda, clique em **Compra dentro do app** (*In-App Purchase*).
3. Clique em **Gerar chave** (*Generate In-App Purchase Key*) ou no **+**.
4. Nome: `RevenueCat Paceless`.
5. Clique em **Gerar** (*Generate*).
6. **Baixe o arquivo `.p8`** (*Download*). ⚠️ A Apple só deixa baixar **uma vez**.
7. Anote o **Key ID** (aparece na linha da chave) e o **Issuer ID** (aparece no topo da página).
8. Envie ao Jonatas **por um canal privado** o arquivo `.p8`, o Key ID e o Issuer ID. Esse arquivo é secreto: não poste em grupo e não suba em lugar público.

---

## O que NÃO precisa fazer

- Não precisa criar as assinaturas (mensal, anual, vitalícia) nas lojas: o Jonatas cria depois que as etapas acima estiverem prontas.
- Não precisa mexer no RevenueCat.
- Nada disso bloqueia o teste dos relógios no TestFlight: a nova versão do app já abre sem isso.

## Quando terminar

Avise o Jonatas com:
- [ ] Jonatas promovido a Admin (ou `.p8` + Key ID + Issuer ID enviados)
- [ ] Paid Apps aceito
- [ ] Banco e impostos Apple preenchidos
- [ ] Merchant account Google criado
- [ ] Trader status declarado
