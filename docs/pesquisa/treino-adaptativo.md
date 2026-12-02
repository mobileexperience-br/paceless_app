# Treino adaptativo no Paceless: pesquisa e proposta

Data: 2026-12-02. Junta quatro pesquisas: apps concorrentes, ciência do treino, repositórios open source e cold start.

**Legenda:** **[E]** é evidência, com fonte. **[O]** é opinião ou recomendação nossa. Quase nenhum fabricante publica o próprio algoritmo, e a maior parte dos artigos foi lida só pelo resumo.

---

## 1. Resumo executivo

- **Ninguém resolve o cold start com ML.** Os apps comerciais usam questionário, começam num estágio conservador de run/walk sem meta de pace e progridem por regras. **[E]** Runna, Garmin Coach, C25K e Zyla fazem assim.
- **A regra semanal de 10% não tem respaldo.** **[E]** No ensaio GRONORUN, uma progressão mais lenta (13 contra 8 semanas, com aumentos de cerca de 10%) não reduziu lesão: 20,8% contra 20,3%. O ensaio testa ritmo de progressão, não os 10% isoladamente. A evidência mais forte (Garmin-RUNSAFE, 2025, com 5.205 corredores) aponta para o **pico numa única sessão**: uma corrida mais de 10% maior que a mais longa dos últimos 30 dias aumenta o risco.
- **ACWR não deve ser gatilho de decisão**: é contestado na literatura **[E]** e, sem histórico, a razão não tem sentido **[O]**.
- **O RPE (`perceived_effort`) é o sinal mais barato e mais bem validado** para corredores recreativos, e já está gravado no banco sem uso. **[E]**
- **O maior buraco de dados hoje:** as atividades importadas do relógio não estão ligadas às sessões do plano. Quem treina só com o relógio aparece como se tivesse pulado o treino.
- **Não existe motor open source maduro de plano adaptativo para iniciantes.** **[E]** O que há aberto são calculadoras de carga e geradores estáticos. Isso confirma a impressão de que "não tem muito".
- **Proposta [O]:**
  1. Regra semanal determinística numa Edge Function agendada.
  2. Registrar eventos brutos desde o dia 1, para o histórico de cada usuário melhorar as decisões semana a semana.
  3. Trava de segurança na sessão mais longa.
  4. LLM só depois, para explicar as decisões. A regra continua decidindo.

---

## 2. O que os concorrentes fazem

| App | Cold start | Adaptação | Treino perdido | IA? | Fonte |
|---|---|---|---|---|---|
| Runna (Strava) | 3 perguntas: há quanto tempo não corre, frequência e tipo de exercício. Começa em run/walk, sem pace | Pace muda só depois de erro ou acerto consistente em vários treinos, ignora outliers e o usuário aceita. Teto semanal: vale o mais conservador entre dois limites | Pular reorganiza a semana. Com mais de 3 perdidos ou 1 semana inteira, oferece "Plan Realignment". "Not Feeling 100%": 3 a 14 dias reduzidos e depois retorno gradual | Diz que **não** usa IA: coaches mais algoritmo | [suporte](https://support.runna.com/en/articles/15231838-how-does-runna-build-your-training-plan-around-your-current-fitness), [pace insights](https://support.runna.com/en/articles/14656203-what-are-pace-insights-and-how-do-they-work), [skip](https://support.runna.com/en/articles/15012850-how-and-when-to-skip-a-run-managing-missed-sessions-in-your-training-plan), [realign](https://support.runna.com/en/articles/10026375-how-to-use-the-plan-realignment-feature), [doente](https://support.runna.com/en/articles/12809806-feeling-unwell-how-to-adapt-your-training-plan) |
| Strava | n/a | Athlete Intelligence só resume a atividade, não prescreve treino | n/a | LLM só explica | [Running Magazine](https://runningmagazine.ca/the-scene/strava-launches-ai-powered-guidance-feature-for-athletes/) |
| Garmin Coach | Meta, nível, dias e data. Coach Galloway (run/walk) | "Adapta pelo desempenho" e mostra um confidence score. Mecanismo fechado | Não publicado | Não | [Garmin](https://www.garmin.com/en-US/newsroom/press-release/sports-fitness/2018-train-for-a-5k-with-garmin-coach-free-adaptive-training-plans-from-garmin/) |
| Garmin DSW | Precisa de semanas de dados do relógio | VO2max, carga aguda/crônica (EPOC), recuperação | Recalcula | Não (Firstbeat) | [manual](https://www8.garmin.com/manuals-apac/webhelp/descentmk3series/EN-SG/GUID-4717F6BA-B325-4EF0-B70E-215E9C0C3490-8538.html) |
| Nike Run Club | Plano fixo de 8 semanas | Ajuste manual. Valor está no áudio | Manual | Não | [Nike](https://www.nike.com/help/a/nrc-plan) |
| TrainAsONE | Importa histórico do relógio ou da Strava | Recalcula tudo a cada treino. RPE opcional | **Não repõe** | Algoritmo (marketing) | [TAO](https://taow.trainasone.com/how-it-works) |
| COROS | Precisa de histórico | Carga de 42 contra 7 dias. 100 a 149% "Optimized", 150% ou mais "Excessive" | Edição manual | Não | [COROS](https://coros.com/stories/coros-metrics/training-load) |
| Polar FitSpark | Funciona sem histórico, "ótimo após 7 dias" | Recuperação noturna, zonas dos últimos 28 dias, VO2max | Recalcula diariamente | Não | [Polar](https://support.polar.com/en/fitspark-daily-training-guide) |
| Couch to 5K (NHS) | Nenhum | Nenhuma. "Tudo bem repetir a semana" | Repetir | Não | [NHS](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan) |
| Zyla (provável "Zila") | "Corre e Anda" | Revisão semanal por evolução e pace | ? | "IA" | [mwm.ai](https://mwm.ai/apps/zyla-corrida-com-ia/6745179898) |

**Padrões [O]:** questionário seguido de estágio conservador. A meta de pace só muda depois de sinal consistente e com o usuário confirmando. Treino perdido não se acumula. Muitas faltas levam a uma pergunta ao usuário e a um realinhamento. O LLM explica e não decide.

---

## 3. Base científica

| Tema | Evidência | Força | Fonte |
|---|---|---|---|
| Regra dos 10% semanal | GRONORUN: 532 iniciantes, plano de 8 contra 13 semanas, lesão 20,3% contra 20,8% | Fraca (ensaio randomizado nulo) | [RUG](https://research.rug.nl/en/publications/no-effect-of-a-graded-training-program-on-the-number-of-running-r/) |
| Progressão de volume | Nielsen 2014: mais de 30% em 2 semanas parece pior para lesões ligadas à distância (não significativo para lesão em geral) | Fraca a moderada | [PMC4060311](https://pmc.ncbi.nlm.nih.gov/articles/PMC4060311) |
| Pico de sessão única | Garmin-RUNSAFE 2025 (medido em **distância** por corrida): corrida maior que a mais longa dos 30 dias anteriores. HR de 1,52 a 2,28 conforme o tamanho do pico. A variação semana a semana e o ACWR não tiveram associação | Moderada (grande coorte) | [PMC12421110](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110) |
| ACWR | Acoplamento matemático e artefato estatístico (Lolli, Impellizzeri 2020/2021) | Contestada | [BJSM](https://bjsm.bmj.com/content/53/15/921.full), [Impellizzeri 2021](https://iris.univr.it/retrieve/e34cfb98-e922-4c2f-aab5-18583ab7e31b/Impellizzeri_What%20Role%20Do%20Chronic%20Workloads%20Play_SportMed_2021.pdf) |
| session-RPE (RPE × min) | 36 estudos de validação. Em recreativos (2025) distinguiu tipos de sessão, e TRIMP não | Boa validade | [Haddad 2017](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5673663/), [Springer 2025](https://link.springer.com/article/10.1186/s40798-025-00969-9) |
| FCmáx 220 − idade | Desvio-padrão de cerca de 10 a 12 bpm entre indivíduos. Tanaka (208 − 0,7 × idade) tem viés menor na média, mas erro individual parecido | Moderada | Tanaka, Monahan e Seals, JACC 2001 (fonte primária ainda não lida; a fonte anterior era um blog) |
| Volume contra intensidade | Run Clever: sem diferença de lesão | Moderada | [PMC6045728](https://pmc.ncbi.nlm.nih.gov/articles/PMC6045728) |
| Destreino | 14 dias parado: VO2max cai cerca de 4% em treinados. Não há dados para iniciantes | Moderada (treinados) | [PubMed](https://pubmed.ncbi.nlm.nih.gov/1487339/) |
| Força e economia de corrida | Força pesada e pliometria melhoram | Moderada | [Springer 2023](https://link.springer.com/article/10.1007/s40279-023-01978-y) |
| Força e prevenção de lesão em corredores | Meta-análise 2024 (1.904 participantes) sem diferença | Não estabelecida | [PMC11052887](https://pmc.ncbi.nlm.nih.gov/articles/PMC11052887) |
| Deload e regras de retorno | Convenção de treinadores | Opinião | n/a |

**Implicações [O]:**
- O plano atual de 8 semanas tem a mesma estrutura do grupo de controle do GRONORUN, que não teve mais lesões. O risco está nos saltos de sessão e nos retornos abruptos.
- Comunicar o fortalecimento como "força e economia", não como "previne lesão".
- Zona 2 para iniciante: usar RPE de 3 a 4 ou o teste da fala, mais do que FC estimada.

---

## 4. Algoritmos e repositórios úteis

**Conceitos:**
- **CTL/ATL/TSB (Banister/PMC):** médias móveis exponenciais de 42 e 7 dias, com `TSB = CTL − ATL`. Só começa a significar algo depois de semanas de dados. **[O]** Serve para monitorar, não para decidir.
- **TRIMP:** precisa de FC.
- **sRPE:** funciona sem relógio.
- **VDOT:** só faz sentido depois de 5 km contínuos.

| Repo | Linguagem | Licença | Stars | O que tem | Uso para nós |
|---|---|---|---|---|---|
| [GoldenCheetah](https://github.com/GoldenCheetah/GoldenCheetah) | C++ | GPL-3.0 | 2275 | PMC, Banister, TRIMP, GOVSS | Referência de fórmulas. Ler e reimplementar, **não copiar** |
| [sport-activities-features](https://github.com/firefly-cpp/sport-activities-features) | Python | MIT | 22 | TRIMP, zonas de FC | Portável para TS |
| [m27w/training-load](https://github.com/m27w/training-load) | TypeScript | ver repo | n/d | sRPE, TRIMP, EWMA, monotonia, Banister | Referência. Reimplementar na Edge Function (lib nova exige aprovação) |
| [hivrich/vdot-calculator](https://github.com/hivrich/vdot-calculator) | TypeScript | MIT | 1 | Tabelas VDOT | Fase depois dos 5 km |
| [ropensci/Athlytics](https://github.com/ropensci/Athlytics) | R | ver repo | 66 | ACWR, EF, decoupling | Referência de métricas de FC |
| [Kalman-Fitness-Fatigue](https://github.com/DorotheaKolossa/Kalman-Fitness-Fatigue) | MATLAB | ver repo | 3 | Fitness-fatigue com incerteza | Ideia futura para cold start |
| [FFM-identifiability](https://github.com/JessePalmer1/FFM-identifiability) | n/d | ver repo | n/d | Identificabilidade de Banister com dados esparsos | Mostra por que **não** usar no MVP |
| [garmin-training-log](https://github.com/Brown-cell/garmin-training-log) | n/d | ver repo | n/d | Classifica sessões pelas voltas | Ideia para vincular atividade a sessão |
| [AnalogGhost/c2k](https://github.com/AnalogGhost/c2k) | Kotlin | GPL-3.0 | 41 | C25K estático | Estrutura de estágios |
| [EVMCOD/traincurve-core](https://github.com/EVMCOD/traincurve-core) | TypeScript | AGPL-3.0 | 0 | CTL/ATL/TSB + coach de IA | Só referência (AGPL contamina) |
| [karalyndewalt/FastAsYouCan](https://github.com/karalyndewalt/FastAsYouCan) | Python | sem licença | 40 | Gerador de plano por VDOT | Só leitura |
| [xuandao/pbRun](https://github.com/xuandao/pbRun) | TypeScript | sem licença | 34 | VDOT, zonas, Garmin | UX, só leitura |

Repositórios sem licença: não reutilizar código.

---

## 5. Proposta para o Paceless [O]

### 5.1 Regras v1 de adaptação semanal

**Onde roda:** Edge Function agendada por pg_cron, disparada no fechamento da semana do usuário. Isso segue a regra do projeto de manter a lógica no servidor.

**Entradas por semana:**

| Entrada | Definição |
|---|---|
| `done` | Sessões de corrida concluídas, contando atividades do relógio vinculadas |
| `planned` | Sessões planejadas (até 3) |
| `rpe_avg` | Média do RPE das sessões concluídas (escala 1 a 10) |
| `rpe_high_count` | Sessões com RPE ≥ 8 |
| `pain_max` | Maior dor reportada na semana (0 a 10), com flags `pain_altered_gait` e `pain_next_day` |
| `completed_fraction_avg` | Fração média dos intervalos ou da duração cumpridos |
| `skip_reasons` | Motivos de pulo |
| `days_since_last_run` | Dias desde a última corrida |
| `longest_30d` | Maior duração de corrida nos últimos 30 dias |
| `hr_avg` / `hr_max` | Opcionais |

**Ações**, avaliadas em ordem, e a primeira que casar vence:

| # | Condição | Ação |
|---|---|---|
| 1 | `pain_max ≥ 4` (0 a 10), dor que fez mancar ou alterar a passada, ou dor no dia seguinte | **Reduzir**: volta 1 semana, sugere 2 a 3 dias sem corrida e mostra aviso para procurar orientação se persistir. Dor que fez interromper a sessão: pausa o plano e pede reavaliação antes de voltar |
| 1b | `pain_max` de 1 a 3, que some após a sessão | **Manter** (não avança). Fonte do limiar: modelo de monitoramento de dor usado em reabilitação de tendão (Silbernagel), adaptado **[O]** |
| 2 | Pausa ≥ 28 dias | **Reduzir**: reavaliação, volta para a semana 1 ou 2 |
| 3 | Pausa de 14 a 27 dias | **Reduzir**: volta 2 semanas |
| 4 | Pausa de 7 a 13 dias | **Reduzir**: volta 1 semana |
| 5 | `done = 0` e nenhum pulo com motivo `time` ou `weather` | **Reduzir**: volta 1 semana |
| 6 | `rpe_high_count ≥ 2`, ou `rpe_high_count ≥ 1` com `done ≤ 2` | **Repetir** a semana |
| 7 | `done < 2` | **Repetir** (é a regra 2/3 que já existe) |
| 8 | `done ≥ 2` e (`rpe_avg > 5` ou `completed_fraction_avg < 0,8`) | **Manter**: repete com a mesma carga e sem culpa |
| 9 | `done ≥ 2`, `rpe_avg ≤ 5` e `completed_fraction_avg ≥ 0,8` | **Avançar** |

Por que 5 e não 6: as sessões do plano são leves (alvo RPE 3 a 4, teste da fala). Média 6 numa semana de run/walk já indica que a carga está no limite para um iniciante. O valor é convenção **[O]** e deve ser recalibrado com os dados de `plan_adjustments`.

**Ajustes:**
- Pulo por "time" ou "weather" conta como falta para a regra 2/3, mas nunca faz o plano recuar sozinho (regra 5). Pulo por "pain" dispara a regra 1.
- **Trava de segurança, aplicada depois de qualquer ação:**
  - Nenhuma sessão planejada passa de `max(1,10 × longest_30d, longest_30d + 5 min)`, medida pela **duração total** da sessão (ou distância, quando houver GPS).
  - Não aplicar ao tempo de corrida contínua: com 1 a 2 minutos de base, 10% trava a progressão. O bloco contínuo segue os estágios do plano, que já sobem de forma gradual.
  - Sem histórico (`longest_30d` nulo), o teto é a duração da sessão da semana inicial definida no onboarding.
  - Se o avanço passar do teto, a sessão é cortada no teto e a semana avança "pela metade".
  - Fonte: Garmin-RUNSAFE mediu distância em corredores já ativos. A extrapolação para duração e o piso de +5 min são nossos **[O]**.
- **Confiança:** com menos de 3 sessões observadas no total, a regra só pode mover 1 passo.
- **Avanço manual:** o botão de avançar ou repetir continua existindo. A escolha manual vence a regra e fica registrada com `source = 'manual'`.

**Falta dentro da semana:**
- Perdeu 1 sessão: não compensa. Pode arrastar o treino para outro dia da mesma semana, mas nunca 2 sessões no mesmo dia nem corridas em dias consecutivos.
- Perdeu mais de 3 sessões ou 1 semana inteira: modal de realinhamento ("retomar de onde parei" ou "voltar 1 semana").
- "Não estou 100%": pausa de 3 a 14 dias. A primeira sessão de volta fica em cerca de 50% com RPE máximo de 3. Se houve febre, mostra aviso médico.

**RPE:**
- Pergunta obrigatória e de um toque ao fim de toda corrida, com escala de 1 a 10 e rótulos em PT-BR.
- Até 30 minutos depois da sessão, pelo protocolo validado.
- Sem RPE, a sessão conta para `done` mas fica fora de `rpe_avg`.

**FC:**
- Nunca bloqueia nem avança sozinha na v1.
- É usada para estimar a FCmáx e mostrar a zona 2 como informação.
- FC média acima do teto da zona 2 em 2 ou mais sessões, junto com RPE ≥ 6: reforça a ação **Manter**. FC sozinha nunca dispara ação (FCmáx estimada erra cerca de 10 bpm).

**Pace:** sem meta de pace no plano de 8 semanas, como fazem Runna e C25K.

**Dados do relógio:**
- Vincular cada atividade importada à sessão do plano: mesmo dia (ou ±1 dia se a sessão estiver pendente), tipo corrida e duração entre 60% e 150% da planejada.
- A atividade vinculada marca a sessão como concluída e alimenta `completed_fraction` e a FC.
- Sem sessão compatível, a atividade conta só para `longest_30d`.
- O RPE é pedido por notificação depois da importação.

**Força:** fora da regra adaptativa na v1. Só se registra se foi feita.

### 5.2 Estratégia de cold start

1. **Prior (onboarding).** Perguntas que mudam a decisão:
   - nível (já existe);
   - "Quantos minutos você consegue correr sem parar hoje?" (0, 1, 5 ou 10 ou mais), que define o estágio inicial;
   - dias de atividade física nas últimas 4 semanas;
   - dor ou lesão nos últimos 6 meses (se sim, começa um estágio abaixo);
   - dias disponíveis;
   - idade (opcional, só para FCmáx);
   - triagem PAR-Q+ (versão atual do questionário); qualquer "sim" mostra recomendação de liberação médica antes de começar;
   - idade mínima de 18 anos ou fluxo próprio para menores (não pesquisado).
2. **Primeira sessão como calibração**, sem "teste" separado:
   - RPE ≥ 8, dor ≥ 4 ou sessão incompleta na primeira sessão: desce 1 estágio já na sessão seguinte.
   - Subir de estágio exige as 2 primeiras sessões completas com RPE ≤ 4. Uma sessão só não basta: o iniciante tende a superestimar a capacidade no primeiro dia e a dor tardia (DOMS) aparece 24 a 72 h depois.
   - Nunca subir mais de 1 estágio no total durante a calibração.
3. **FCmáx:**
   - Começa pela fórmula de Tanaka (208 − 0,7 × idade) como prior.
   - É trocada pelo maior valor observado confiável, descartando picos de artefato.
   - Até lá, a zona 2 é definida por RPE de 3 a 4 ou pelo teste da fala.
4. **Personalização progressiva:**
   - Semana 1: prior mais calibração.
   - Semanas 2 a 3: a regra semanal já decide.
   - Semanas 4 a 6: dá para personalizar a duração das corridas contínuas.
   - O peso passa do prior para o histórico (média móvel exponencial de RPE e aderência).
5. **Prior populacional (futuro):** com volume de usuários, usar a taxa de conclusão de cada estágio por perfil para recalibrar o plano base. É assim que o cold start se resolve de forma coletiva.

### 5.3 O que registrar desde o dia 1

**Princípio:** guardar eventos brutos imutáveis. Os agregados se recalculam depois.

- **`session_feedback`** (nova): `plan_session_id`, `activity_id`, `rpe` (1 a 10), `pain_level` (0 a 10), `pain_location`, `pain_altered_gait`, `pain_next_day`, `completed_fraction` (0 a 1), `skip_reason` (`time`, `fatigue`, `pain`, `weather`, `motivation`, `other`), `created_at`.
- **`plan_adjustments`** (nova): `week_number`, `decision` (`advance`, `hold`, `repeat`, `regress`), `source` (`rule`, `manual`, `llm`), `rule_version`, `rule_fired`, `inputs` (jsonb), `created_at`. Serve para auditoria, para explicar ao usuário, para fazer replay de regras novas e como dado para a LLM.
- **`user_physiology_estimates`** (nova): `hr_max_estimate`, `hr_max_source` (`age_formula`, `observed`), `sessions_observed`, `longest_run_30d_seconds`, `updated_at`.
- **`activities.plan_session_id`**: coluna nullable com o vínculo à sessão do plano.
- **`onboarding_answers`**: jsonb versionado.
- **Regras gerais:**
  - RLS com `user_id = auth.uid()` em todas as tabelas.
  - `on delete cascade` a partir de `auth.users`.
  - O AsyncStorage de antes do cadastro inclui RPE e motivo de pulo, para migrarem junto no signup.

### 5.4 LLM depois

- **Papel:**
  - Explicar a decisão da regra ("repetimos a semana porque 2 corridas ficaram com esforço 8").
  - Escrever o feedback semanal.
  - Tratar exceções em texto livre.
  - **Não decide a progressão**, como fazem Strava e Runna.
- **Onde roda:** Edge Function, com a chave só no servidor.
- **Entrada:** os mesmos eventos agregados, sem identificadores.
- **Custo estimado por usuário por mês.** Premissas: 1 chamada por semana (cerca de 4,3 por mês), cerca de 2.000 tokens de entrada e 300 de saída, modelo de classe pequena (Haiku) a cerca de US$ 1 por milhão de tokens de entrada e US$ 5 por milhão de saída. **Os preços precisam ser conferidos na tabela atual antes de decidir.**
  - Conta: entrada 2.000 × US$ 1/M = US$ 0,002; saída 300 × US$ 5/M = US$ 0,0015. Por mês: 4,3 × 0,0035 ≈ **US$ 0,015 por usuário** (conferida).
  - Chat sob demanda, 10 mensagens por mês com 3.000 tokens de entrada e 300 de saída: 10 × (0,003 + 0,0015) ≈ US$ 0,045. Histórico de conversa reenviado a cada mensagem faz a entrada crescer; com prompt caching o custo cai.
  - Pior caso sem limite: um usuário abusivo com 1.000 mensagens por mês custa cerca de US$ 4,50, mais que muitas assinaturas. Por isso o limite no servidor é obrigatório.
  - Um modelo médio custa por volta de 3 vezes mais.
  - Conclusão: o custo é desprezível perto da assinatura. O risco está em abuso, então é preciso limite por usuário no servidor.
- **LGPD:** mandar dados à LLM é uma finalidade nova e pede consentimento próprio.

---

## 6. Riscos

- **LGPD:**
  - FC, dor e lesão são dados pessoais sensíveis (art. 5º, II) e exigem consentimento específico e destacado (art. 11, I). A exceção de "tutela da saúde" dificilmente cobre um app comercial.
  - O consentimento precisa ser separado e revogável. Revogar faz as features adaptativas voltarem aos defaults.
  - Validar com advogado.
  - Fontes: [Lei 13.709](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), [nota técnica da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/documentos-tecnicos-orientativos/nt-6_2025-fis_cgf_anpd_nota_tecnica__pub__6.pdf), que não foi lida.
- **Políticas de loja:** Health Connect e HealthKit têm políticas próprias, como a proibição de usar os dados para publicidade. Não pesquisamos.
- **Analytics:** o Microsoft Clarity não pode capturar telas com dados de saúde.
- **Responsabilidade:** recomendação de treino com dor envolvida exige aviso e triagem PAR-Q.
- **Calibragem:** os thresholds são convenção, não evidência. Por isso o `rule_version` e o replay.
- **Ruído do relógio:** FC de pulso tem artefatos e o vínculo automático pode errar. O usuário precisa poder desfazer o vínculo.
- **Aderência:** recuar demais desmotiva. A ação **Manter** usa linguagem "sem culpa".

## 7. Perguntas para o Pedro

1. Qual app ele citou: "Zila" ou "Kaiser"? Seria o Zyla – Corrida com IA? Ou Kaizen?
2. O app pode **mudar o plano sozinho**, ou sempre sugere e o usuário confirma, como faz a Runna?
3. O RPE pode virar pergunta obrigatória ao fim de cada corrida?
4. Entra no onboarding a pergunta "quantos minutos consegue correr sem parar"? E a triagem PAR-Q?
5. Os thresholds de pausa e de RPE da tabela 5.1 estão aceitáveis?
6. A ação "Reduzir" pode voltar semanas, ou só repetir?
7. A adaptação é recurso premium ou free? O limite é imposto no servidor de qualquer forma.
8. A LLM entra em que fase, e com qual orçamento por usuário?
9. Os consentimentos de dados de saúde vão para o onboarding ou para o momento de conectar o relógio?

## 8. Lacunas da pesquisa

- Os artigos foram lidos pelo resumo.
- Fórmulas dos fabricantes não são publicadas.
- Não encontramos a taxa de conclusão do C25K nem dados de destreino em iniciantes.
- Concorrentes não pesquisados: Zwift Run, Strava Instant Workouts, ASICS Runkeeper, adidas Running, Joggo, C25K da Zen Labs, Campus Coach, Kaizen e apps brasileiros de assessoria (ex.: MFIT, Treinus). Repositório a avaliar: [Runalyze](https://github.com/Runalyze/Runalyze) (PHP, licença a conferir).
- As contagens de stars da seção 4 são de 2026-12-02 e mudam.
- Os thresholds da tabela 5.1 (RPE 5, dor 4, pausas de 7/14/28 dias, teto +10%) são convenção de treinadores ou extrapolação, não valores testados em iniciantes.
- A nota técnica da ANPD e o PAR-Q não foram lidos.
- Se precisar de pesquisa no navegador logado (fórum do intervals.icu, Runna), dá para montar um prompt para o usuário rodar.
