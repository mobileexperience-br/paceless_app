---
title: "Paceless — Corra Junto"
subtitle: "Planejamento inicial da feature de encontrar corredores por região (versão revisada)"
date: "19/11/2026"
---

# 1. A ideia

Ideia do Pedro, enviada por áudio em 16/11/2026:

> "Seria tipo um Tinder para corredores, um app com o mesmo propósito que ele tem hoje, corrida para iniciantes, mas que fosse possível localizar pessoas. Por exemplo, vou viajar ou estou num lugar e quero localizar pessoas daquela mesma região para combinar corrida."

**Resumo:** o Paceless continua sendo o app de treino para iniciantes e ganha uma camada social. Com ela, a pessoa encontra gente perto dela, em casa ou viajando, para correr junto.

**Sobre o "Tinder":** a comparação vale para a **descoberta** (ver quem está perto e combinar), não para o posicionamento. O Corra Junto não é app de encontros, e a palavra "Tinder" não deve aparecer em nenhuma comunicação externa.

**Princípio da feature (alinhado ao PRD 1.1):** o PRD diz que comparar por pace pode desmotivar o iniciante e deixa ranking por velocidade fora do escopo. Por isso o Corra Junto agrupa pessoas pela **fase do plano** (ex.: "semana 3 do plano de 5 km", "alterna caminhada e corrida"), e não pela velocidade.

Nome provisório: **Corra Junto**. Pode mudar.

Como ler este documento: tudo o que está marcado como **[Proposta]** ainda precisa da decisão do Pedro.

# 2. Por que faz sentido (hipóteses a validar)

As frases abaixo são **hipóteses**, não fatos comprovados. Ainda não medimos nada disso com usuários do Paceless.

- **Companhia ajuda a manter a constância.** É uma percepção comum entre corredores; vamos testar se, no Paceless, quem corre em grupo mantém o plano por mais tempo.
- **Retenção e boca a boca.** Quem combina corrida pelo app teria motivo para abrir o app toda semana e chamar amigos.
- **Diferencial real:** não é "correr com desconhecidos" (isso já existe), e sim **"um grupo no mesmo ponto do plano de iniciante, ligado ao treino do dia"**.
- **Viagem.** É o caso de uso que motivou a ideia, mas também o mais difícil: exige ter gente em várias cidades ao mesmo tempo (ver seção 9).

## O que já existe no mercado

Levantamento feito com conhecimento geral, **sem pesquisa recente**. Confirmar os recursos atuais de cada um antes de usar com terceiros.

| Alternativa | O que faz | Onde falha para o iniciante | O que o Paceless faz diferente |
|---|---|---|---|
| Strava (clubes e eventos) | Clubes com corridas em grupo, rotas | Público já corre; ritmo e comparação intimidam | Grupo pela fase do plano, sem ranking |
| Nike Run Club | Treinos guiados e desafios | Social é virtual, não presencial | Encontro presencial perto de casa |
| parkrun | Corrida gratuita, semanal, em grupo, no seu ritmo | Poucos locais no Brasil; não tem plano de treino | Mostra o formato que funciona; usar como referência |
| Assessorias e grupos de WhatsApp | Treino em grupo com professor | Pago, ou informal e difícil de achar | Fácil de achar e de graça para começar |
| Apps de "parceiro de corrida" | Achar parceiro 1:1 | Costumam falhar por falta de gente na região | Começa por eventos em grupo e por uma cidade |

# 3. Como funcionaria (visão do usuário)

## 3.1 MVP (Fase 1): eventos em grupo

1. **Ativar o perfil de corredor.** A feature é desligada por padrão; a pessoa escolhe participar. Perfil mínimo:
   - obrigatório: primeiro nome e fase do plano (ex.: "semana 3", "corre e caminha");
   - opcional: foto;
   - **não aparece:** pace, endereço, posição exata, nem horários e bairro juntos (para não permitir prever onde a pessoa estará).
   - Uma tela simples explica o que os outros vão ver, com uma prévia "como os outros te veem".
2. **Ver eventos perto.** Lista de eventos na cidade ou região, filtrados por fase do plano e horário. Cada evento mostra quantas pessoas confirmaram e quem criou (com histórico).
3. **Entrar no evento.** O local exato aparece só para quem entrou. O evento usa o **treino do dia do plano** como referência (ex.: "30 min alternando caminhada e corrida") e tem a regra "ninguém fica para trás".
4. **Mural do evento.** Mensagens de texto entre os participantes (sem imagens). Dá para silenciar ou sair.
5. **No dia.** Botão para compartilhar os detalhes do evento com um contato de confiança e atalho para ligar 190.
6. **Depois.** Check-in de presença, e a sessão conta no plano de quem participou (versão simples). Denunciar e bloquear disponíveis em todo lugar.

**Tela vazia (importante):** se não houver evento perto, a tela mostra eventos oficiais do Paceless, sugere criar o primeiro evento e oferece "me avise quando houver evento perto". A pessoa nunca vê só "nenhum resultado".

**Acessibilidade:** telas compatíveis com leitor de tela, "caminhada e corrida" como nível válido e informação de percurso plano ou acessível no evento.

![Ativar o perfil de corredor](img/corra-junto/01-ativar-perfil.svg)

![Evento em grupo no MVP](img/corra-junto/02-evento-grupo.svg)

## 3.2 Fase 2: convite 1 para 1 e modo viagem

- **Convite 1:1:** a pessoa propõe dia, horário e local público; a outra aceita ou recusa. O chat só abre depois do aceite.
- **Modo viagem:** a pessoa informa cidade e datas e vê eventos de lá. Só faz sentido quando houver gente em várias cidades.
- **Avaliação pós-corrida.**

![Convite 1 para 1 (Fase 2)](img/corra-junto/03-convite-1a1.svg)

![Modo viagem (Fase 2)](img/corra-junto/04-modo-viagem.svg)

## 3.3 Fase 3: extras

- Mapa, selos e conquistas sociais, e a confirmação dupla de corrida 1:1 contando no plano das duas pessoas.

# 4. Duas formas possíveis (decisão do Pedro)

| | **A) 1 para 1 (estilo "match")** | **B) Grupos e eventos abertos** |
|---|---|---|
| Como é | Vejo pessoas e convido uma | Alguém cria "Corrida sábado 7h no Parque", outros entram |
| Prós | Mais pessoal, mais perto da ideia original | Mais seguro, funciona com menos usuários |
| Contras | Risco maior de segurança; sem gente na região, não mostra ninguém | Menos "mágico" |
| Recomendação | Fase 2 | **Começar por aqui (MVP)** |

**[Proposta]** Lançar com **B (eventos em grupo)** e liberar o 1:1 na fase seguinte.

Atenção: grupo **não garante** segurança. Um evento com duas pessoas é, na prática, um encontro 1:1. Por isso as regras da seção 5 valem também para eventos.

# 5. Segurança e privacidade (obrigatório desde o primeiro dia)

Esta feature envolve **encontro presencial entre desconhecidos**. É o ponto mais sensível de todo o projeto. Tudo abaixo é **critério para a Fase 1 ir ao ar**, a validar com o advogado.

## 5.1 Idade mínima de 18 anos

- A data de nascimento passa a ser obrigatória para ativar o perfil, e a checagem de 18+ é feita no servidor.
- Autodeclaração sozinha não basta: o ECA Digital (Lei 15.211/2025) não aceita a autodeclaração como único meio em serviços com risco a menores. Proposta: somar os sinais de idade das lojas (Apple e Google oferecem isso) e, para quem **cria** eventos, verificação reforçada (telefone verificado e, se possível, documento com selfie).
- Se for descoberto um menor: bloqueio do recurso e exclusão dos dados dele no Corra Junto.
- Revisar a classificação etária do app nas duas lojas.

## 5.2 Localização

- O app **só guarda a região já arredondada** (cidade ou área de cerca de 1–2 km), nunca a coordenada exata do GPS. Assim não dá para descobrir a posição real da pessoa nem cruzando buscas.
- Distâncias exibidas em faixas ("menos de 2 km"), e a busca tem limite de uso.
- O local exato do evento só aparece para quem entrou nele.
- Nunca rastreamento em tempo real e nunca localização em segundo plano.

## 5.3 Moderação (pré-requisito da Fase 1)

- **Bloquear e denunciar** em todo perfil, evento e mensagem. A denúncia leva junto as mensagens recentes, para quem modera ver o contexto.
- **Responsável nomeado** e **prazo de resposta** (proposta: até 24h).
- **Painel simples de moderação** (fila de denúncias e botão de suspender), incluído na estimativa.
- Denúncia grave (assédio, violência): suspensão imediata e revisão por uma pessoa.
- Nada de suspensão automática só por contagem de denúncias, porque um grupo poderia usar isso para derrubar alguém. Denúncias de contas diferentes e antigas pesam mais, e há direito a recurso.
- Quem foi banido não pode criar outra conta (vínculo por telefone).
- Política de conduta da comunidade e política de faltas (no-show).

![Denúncia e moderação](img/corra-junto/05-seguranca-denuncia.svg)

## 5.4 Mensagens

- Só texto no MVP, sem imagens.
- Filtro de palavras como primeira barreira (não pega tudo; por isso a denúncia é essencial).
- Mensagens guardadas por tempo limitado (proposta: 90 dias após o evento).

## 5.5 Grupos de risco

- Foto, nome, horários e bairro juntos permitem perseguição. Por isso o perfil público é mínimo (seção 3.1).
- **[Proposta]** Avaliar eventos só para mulheres.

## 5.6 LGPD

- Base legal: consentimento explícito, separado do resto do app.
- Finalidade clara, prazo de retenção definido (ex.: apagar dados de viagem depois das datas) e relatório de impacto (RIPD) antes do lançamento.
- A pessoa consegue desligar e apagar tudo a qualquer momento.
- Política de privacidade e Termos de Uso atualizados, incluindo responsabilidade em encontros presenciais. Revisão pelo advogado ou DPO.

## 5.7 Exigências das lojas

Apple (diretriz 1.2, conteúdo de usuários) e Google Play (política de conteúdo gerado por usuários) pedem:

| Requisito | Situação |
|---|---|
| Termos aceitos antes de usar o recurso | A fazer |
| Filtro de conteúdo | A fazer |
| Denunciar e bloquear | A fazer |
| Resposta às denúncias em prazo curto | A fazer (responsável + 24h) |
| Contato de suporte publicado | Conferir |
| Excluir a conta dentro do app | Conferir |
| Classificação etária revisada | A fazer |

# 6. Como seria construído (resumo em linguagem simples)

Tudo dentro da estrutura que já existe, **sem servidor novo**.

- **Banco de dados:** novas tabelas para perfil de corredor, eventos, participantes, mensagens, bloqueios e denúncias. Outros usuários só leem uma versão reduzida do perfil (primeiro nome, região, fase do plano), nunca a tabela completa.
- **Idade:** o campo de data de nascimento já existe, mas é opcional e a atualização do banco que o criou ainda não foi aplicada no servidor de produção. Isso precisa ser feito antes.
- **Região:** no MVP, a pessoa escolhe a cidade numa lista oficial (IBGE). Não precisa de busca por raio em km nem de API externa de mapas. Raio em km pode entrar depois.
- **Mensagens do evento:** é a primeira vez que o app terá mensagens em tempo real. É a parte com mais risco técnico. **[Proposta]** Começar com um mural simples de mensagens (atualiza ao abrir) e só depois evoluir para chat ao vivo.
- **Notificações push:** o envio de push **já existe** no app. Falta ligar os avisos do Corra Junto a ele (novo participante, nova mensagem, lembrete do evento) e criar as preferências de notificação dessa área.
- **Regras sensíveis no servidor:** limites, moderação, filtro de palavras e checagem de idade.
- **Limites free/premium:** reaproveitam o mesmo mecanismo de cota semanal que o app já usa.
- **Mapa:** opcional. Exige uma biblioteca nova e uma nova versão do app nas lojas (não sai por atualização automática). Fica para depois.

# 7. Free vs Premium [Proposta, hipótese]

A monetização do app ainda está em aberto (PRD 2.1 e DEC-07). Esta tabela é uma **hipótese** que depende dessa decisão.

O ponto principal: no começo, o que falta é **gente criando eventos**. Se só o premium puder criar, a lista fica vazia. Por isso a proposta é deixar o básico livre e cobrar pelo que não trava a rede.

| Recurso | Free | Premium | Por quê |
|---|---|---|---|
| Ver eventos da região | Sim | Sim | Sem isso não há feature |
| Entrar em eventos | Sim | Sim | Precisamos de participantes |
| Criar eventos | Sim (com verificação) | Sim | Oferta é o gargalo no início |
| Filtros avançados | Não | Sim | Valor percebido, não trava a rede |
| Destaque do evento | Não | Sim | Bom para assessorias |
| Convite 1:1 (fase 2) | 1 por semana | Ilimitado | Limita abuso e gera valor |
| Modo viagem (fase 2) | — | Sim, quando houver base em várias cidades | Hoje entregaria tela vazia |

O limite é sempre checado no servidor, como no resto do app.

# 8. Fases, estimativa e critérios para avançar

**Onde isso entra no roadmap do PRD:** hoje comunidade é **P2 (R2, EXT-01)**, condicionada a validação de mercado, consentimento e integrações, e "feed social" está fora do MVP. Os itens P1 (notificações, musculação, nutrição, gráficos) vêm antes. Colocar o Corra Junto antes exige decidir **quais P1 saem ou atrasam** (pergunta 4 da seção 10).

| Fase | Conteúdo | Estimativa | Critério para avançar |
|---|---|---|---|
| 0 — Decisões | Pedro responde a seção 10; textos legais; advogado | 1–2 semanas | Respostas e textos aprovados |
| 0.5 — Teste barato | Enquete no app (10–15 usuários) + eventos oficiais Paceless em Brasília divulgados num card simples com link para grupo | 2–4 semanas | Ex.: interesse de X% dos ativos e eventos com 3+ pessoas presentes |
| 1 — MVP Eventos | Perfil mínimo, eventos por cidade, mural, evento ligado ao treino do dia, segurança, moderação e painel, push | 5–6 semanas + 1 semana de testes e lojas | Ex.: % que ativa o perfil, eventos por semana, comparecimento, efeito em D30 |
| 2 — 1:1 e Viagem | Convite individual, modo viagem, avaliação | 2–3 semanas + 1 semana de testes e lojas | Só se as metas da Fase 1 forem atingidas |
| 3 — Extras | Mapa (nova versão nas lojas), selos, confirmação dupla 1:1 no plano | 2 semanas + 1 semana de testes e lojas | — |

![Fases e critérios para avançar](img/corra-junto/06-fases.svg)

Premissas: **uma pessoa desenvolvendo**, com apoio de agentes de IA; o app atual já publicado e estável. Os números de meta (X%) são a definir junto com o Pedro.

**Métricas que o Corra Junto deve mover** (ligadas ao PRD 1.4): aderência ao plano e retenção D7/D30 de quem participou de evento, comparada com quem não participou.

# 9. Riscos

1. **Base vazia (o maior risco).** Apps de parceiro de corrida costumam morrer por falta de gente na mesma região. Como reduzir:
   - medir antes quantos usuários ativos existem por cidade;
   - abrir só onde houver uma densidade mínima (ex.: N eventos por semana na cidade);
   - **piloto de 4–6 semanas em Brasília**, em um parque, com 2–3 corridas fixas semanais "Paceless Iniciante" (ex.: sábado 7h) e um anfitrião próprio ou embaixador;
   - assessorias como parceiras, com contrapartida (destaque, captação de alunos iniciantes, Premium para o professor). Atenção: elas podem ver o app como concorrente.
2. **Viagem sem gente do outro lado.** O modo viagem depende de várias cidades com base ao mesmo tempo. Alternativa barata: indicar eventos públicos de terceiros (como parkrun) na cidade de destino.
3. **Segurança e perseguição.** Um incidente grave afeta a marca. Medidas na seção 5.
4. **Responsabilidade civil.** Incidente ou lesão num evento. Termos de Uso com isenção revisados pelo advogado.
5. **Custo de moderação e de eventos oficiais.** Precisa de dono e de estimativa em horas por semana.
6. **Perder o usuário para o WhatsApp.** Depois do primeiro encontro, o grupo pode migrar e sair do app. Manter no app o que é útil: treino do dia, check-in e progresso no plano.
7. **Foco do produto.** A parte social precisa reforçar "corra com quem está no mesmo ponto do plano", e não virar app de encontros.
8. **Ritmos diferentes no mesmo evento.** O iniciante fica para trás sozinho. Regra "ninguém fica para trás" e agrupamento por fase do plano.
9. **Prioridade.** Antes: o app atual no ar, o servidor ativo, as contas das lojas e dos relógios resolvidas, e a troca de prioridade com os itens P1.

# 10. Perguntas para o Pedro

1. Começamos com **eventos em grupo** (recomendado) ou direto com **1 para 1**?
2. A proposta de **free vs premium** da seção 7 (criar e entrar em eventos livre no início) faz sentido? Depende também da decisão de monetização (DEC-07).
3. Público: **iniciantes primeiro**, alinhado ao PRD 1.3 (recomendado)? Só confirmar.
4. **Roadmap:** o Corra Junto passa à frente dos itens P1 (notificações, musculação, nutrição, gráficos)? Se sim, quais saem ou atrasam?
5. Topa fazer antes o **teste barato (Fase 0.5)** em Brasília?
6. Quem faz a **moderação das denúncias** no início, e em quanto tempo responde?
7. Quem é o **anfitrião ou embaixador** dos primeiros eventos?
8. Você tem **contatos com assessorias ou grupos de corrida** em Brasília?
9. Quantos **usuários ativos por cidade** temos hoje? (Se não souber, a gente levanta.)
10. Avaliamos **eventos só para mulheres**?
11. O nome **"Corra Junto"** serve ou você tem outro em mente?
12. Sobre as referências da tabela da seção 2 (Strava, parkrun, assessorias): o que você gosta e o que não gosta em cada uma?

# 11. Próximos passos

1. O Pedro responde as perguntas da seção 10.
2. Conversa com o advogado sobre idade, LGPD e Termos de Uso.
3. Teste barato (Fase 0.5) e levantamento da base por cidade.
4. Se o teste der certo: especificação detalhada da Fase 1, com telas, regras e banco.
5. O Pedro aprova a especificação, e a implementação da Fase 1 começa.
