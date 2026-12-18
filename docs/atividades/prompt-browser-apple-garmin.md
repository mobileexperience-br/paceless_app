# Prompt: tarefas no navegador (App Store Connect e portal do Garmin)

Cole o texto abaixo na LLM do navegador. Ela faz as tarefas 1 e 2 sozinha e
para na tarefa 3 para esperar a URL nova.

---

Você vai me ajudar com três tarefas no navegador, para o app de corrida
**Paceless**. Já estou logado nas contas. Siga as regras e as tarefas na ordem.

## Regras

- **Não digite senhas.** Se algum site pedir login ou verificação em duas
  etapas, pare e me avise. Eu faço o login.
- **Não copie, não leia em voz alta e não repita na resposta** chaves secretas,
  tokens ou senhas (Client Secret, Consumer Secret, arquivo `.p8`, tokens de
  URL). Quando precisar citar uma URL que tem token, escreva só o começo dela
  até `/garmin/` e troque o resto por `<token>`.
- **Não apague, não revogue e não crie** chaves, usuários, apps ou
  integrações, a menos que a tarefa peça.
- **Não altere** nenhuma configuração que não esteja descrita aqui.
- Se uma tela estiver diferente do que eu descrevi, pare, descreva o que está
  vendo e pergunte antes de seguir.
- No fim de cada tarefa, escreva um relatório curto: o que fez, o que viu e
  o que ficou pendente.

## Tarefa 1: Issuer ID da App Store Connect API (Apple)

Objetivo: pegar o **Issuer ID** da chave de API que o app usa para enviar
builds ao TestFlight. O Issuer ID **não é segredo**: ele sozinho não dá
acesso a nada.

1. Abra https://appstoreconnect.apple.com
2. Vá em **Usuários e Acesso** (Users and Access).
3. Abra a aba **Integrações** (Integrations). No menu à esquerda, escolha
   **App Store Connect API**. Se aparecer a escolha entre **Equipe** (Team
   Keys) e **Individual**, fique em **Equipe**.
4. No topo da página, acima da lista de chaves, aparece **Issuer ID**: um
   código no formato `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`.
5. Na lista de chaves, confira se existe uma com **Key ID `42XJBTJ4QX`** e
   anote o **nome**, o **acesso** (Admin, App Manager…) e se está **ativa**.
6. **Não** clique em "Gerar chave", "Revogar" nem "Baixar".

Relatório da tarefa 1:
- Issuer ID: (o código completo)
- Chave `42XJBTJ4QX`: existe? nome? acesso? ativa?

## Tarefa 2: reenviar as corridas do Pedro (Garmin)

Objetivo: fazer o Garmin reenviar as atividades e os detalhes das atividades
de um usuário, para o nosso servidor reprocessar com os campos novos
(potência, temperatura, voltas, calorias, passos).

1. Abra o portal de desenvolvedor do Garmin
   (https://apis.garmin.com/tools/login ou o atalho "Endpoint Configuration"
   / "Data Generator" / "Summary Resender" do Garmin Connect Developer
   Program). Se pedir Client ID e Client Secret, **pare e me avise**: eu
   preencho.
2. Abra a ferramenta **Summary Resender**.
3. Preencha:
   - **User ID** (Garmin user id): `204e5e31-4f11-4241-8b75-2609ffc45361`
   - **Período**: de **01/12/2026 00:00** até **hoje, agora**. Se a
     ferramenta aceitar no máximo 24 horas ou 7 dias por vez, faça várias
     janelas seguidas cobrindo todo o período, sem buracos.
   - **Tipo de resumo**: primeiro **Activities**. Envie.
4. Repita o mesmo período com o tipo **Activity Details**. Envie.
5. Para cada envio, anote a resposta do portal: sucesso ou erro, a mensagem
   e o horário.
6. Se aparecer um tipo chamado **Activity Files**, **não** envie: ainda não
   usamos.
7. **Atenção:** existem dois user ids. O outro é de teste
   (`1f0c3703-6dce-4524-8956-51d4ae9e0b92`). **Use só o do Pedro** nesta tarefa.

Relatório da tarefa 2: uma linha por envio, com tipo, janela de datas,
resultado e mensagem.

## Tarefa 3: trocar o token do webhook (Garmin)

Objetivo: trocar a URL que o Garmin usa para mandar os dados ao nosso
servidor, porque o token atual ficou exposto.

**Pare antes de mexer e me peça a URL nova.** Só eu tenho o token novo e
vou te passar a URL completa. O servidor e o portal precisam trocar ao
mesmo tempo: se só um lado trocar, as corridas param de chegar.

Quando eu te passar a URL nova:

1. Abra a ferramenta **Endpoint Configuration**.
2. Hoje as URLs estão no formato
   `https://twfqvvfpnspbdaytrerm.supabase.co/functions/v1/watch-webhook/garmin/<token>`.
3. Troque a URL, colando exatamente a que eu te passar, **somente** nestes
   4 itens:
   - **Activities**
   - **Activity Details**
   - **Deregistrations**
   - **User Permissions Change**
4. **Não** mexa no modo de envio (deixe **Ping** como está) nem nos outros
   itens (Dailies, Sleeps, Activity Files etc.).
5. Salve. Se existir um botão de teste ou validação da URL, use e anote o
   resultado.

Relatório da tarefa 3: os 4 itens trocados (sim/não), o modo de cada um e o
resultado do teste, se houver. Não escreva o token na resposta.
