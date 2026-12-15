# Pesquisa: tela de detalhe da atividade (corrida)

Data: 2026-12-15 (revisão 2, com fontes primárias). Objetivo: deixar o detalhe pós-atividade do Paceless no nível dos melhores apps e explicar cada métrica ao usuário em PT-BR.

**Legenda de dados:** [GPS] pontos lat/lon/tempo; [FC] amostras de frequência cardíaca; [CAD] passos/cadência; [ALT] altitude (GPS ou barômetro); [PERFIL] idade, peso, sexo, FCmáx/FC repouso; [HIST] histórico. ⚠ = dado que o Paceless talvez não armazene hoje.

**Legenda de verificação:**
- **[V]** verificado: li a fonte primária (texto do artigo/página oficial).
- **[V2]** verificado em fonte secundária confiável que leu a primária (por exemplo, uma calculadora que cita o texto integral).
- **[NV]** não verificado: a fonte primária estava bloqueada ou indisponível. O valor vem de resumo de busca ou de conhecimento geral.

---

## 0. Correções desta revisão (resumo)

1. **Minetti 2002:** o custo mínimo medido da corrida foi em **−20%** (1,73 J/kg/m). O custo no plano medido foi **3,40** J/kg/m; o polinômio dá 3,6 em i=0. A faixa testada foi de −45% a +45%. [V]
2. **Keytel 2005:** o coeficiente de idade dos homens é **0,2017** (0,2107 é erro de transcrição). A equação vale para pessoas de 18–45 anos que se exercitam regularmente. A relação FC×gasto só é linear entre ~90 e 150 bpm. Sem VO2máx, o R² é 73,4%. Incluí também a versão com VO2máx. [V]
3. **VO2máx da Firstbeat:** removi o requisito "≥ 10 min acima de 70% da FCmáx", que não está no white paper. O que está lá: segmentos confiáveis, exclusão de semáforo, descida íngreme, terreno mole e drift cardíaco. O erro médio é de ~5% (MAPE); 75% dos treinos geram estimativa após 2 km. Errar a FCmáx em 15 bpm gera 7–9% de erro. [V]
4. **Desacoplamento:** as faixas são < 5%, 5–10% e > 10%. A duração recomendada para corrida é de 1–2 h em ritmo aeróbico, excluindo aquecimento e desaquecimento (antes eu dizia "≥ 40–60 min"). [V]
5. **Tempo em movimento no Strava:** em corridas gravadas pelo app, o Strava usa o **acelerômetro**; pausas do dispositivo são respeitadas. Corridas marcadas como prova, segmentos e **best efforts usam tempo total (elapsed)**, não tempo em movimento. Ajustei a seção de melhores esforços. [V] O limiar de "pace de 30 min/milha" (~0,89 m/s) é [NV].
6. **TRIMP de Banister:** faltavam as constantes das mulheres: **A = 0,86, B = 1,67**. As constantes multiplicativas 0,64/0,86 **não aparecem** em Morton 1990, que só traz os expoentes; a origem é atribuída a um capítulo de Banister de 1991. [V2]
7. **ACSM:** a equação vale para v > 134 m/min (8,0 km/h, pace ≈ 7:28/km) em estado estável. Ela superestima o custo (~15% em atletas). Usar a ACSM para estimar o VO2máx é extrapolação, então rebaixei a abordagem na seção 2.10. [V2]
8. **Tanaka:** em 180 maratonistas recreacionais, a fórmula **superestimou a FCmáx das mulheres em ~5 bpm** e acertou nos homens (diferença de 1,6 bpm). O artigo original de 2001 não foi lido (PubMed bloqueado). [V] estudo de validação; [NV] artigo original.
9. **GAP do Strava 2017:** o post original estava bloqueado (403). O mínimo em ≈ −9%, contra ≈ −18% no modelo antigo, vem de resumo de busca. [NV]
10. **Concorrentes:** adicionei o Strava Athlete Intelligence (resumo em texto sob o quadro de estatísticas, só para assinantes), o Coros (Training Load Baixa/Média/Alta e Base Fitness de 42 dias), o Polar Running Index (≥ 12 min, > 6 km/h, com FC) e o Apple (zonas por %FCmáx, que exigem data de nascimento).

---

## 1. O que os apps líderes mostram

| App | O que aparece no detalhe | Verificação |
|---|---|---|
| **Strava** | Mapa; quadro de estatísticas (distância, pace com base no tempo em movimento, tempo em movimento, elevação, calorias); **resumo em texto do Athlete Intelligence logo abaixo do quadro**, com opção "Say More" (assinantes, desde fev/2025); splits; gráficos de pace/GAP/elevação/FC; zonas; Relative Effort; best efforts; segmentos | [V] Athlete Intelligence: https://support.strava.com/hc/en-us/articles/26786795557005-Athlete-Intelligence-on-Strava ; press: https://press.strava.com/articles/strava-enhances-subscriber-experience-with-updates-to-key-features |
| **Strava Relative Effort** | Mede o trabalho cardiovascular a partir da FC, ou da Percepção de Esforço quando não há FC. É personalizado pelas zonas do usuário e ponderado por esporte. Exibe uma faixa semanal sugerida a partir da média das últimas **3 semanas** | [V] https://support.strava.com/hc/en-us/articles/360000197364 |
| **Garmin Connect** | Estatísticas; Training Effect aeróbico e anaeróbico (0–5) e **7 rótulos de "benefício principal"** (ex.: "Highly Impacting VO2 Max"); carga; zonas; gráficos; voltas | [V] manual fēnix 7: https://www8.garmin.com/manuals/webhelp/GUID-C001C335-A8EC-4A41-AB0E-BAC434259F92/EN-US/GUID-7275629E-743A-4658-A284-C84F42A66AE5.html ; a lista completa dos 7 rótulos é [NV] e varia por dispositivo |
| **Apple (Treino/Fitness)** | Splits, segmentos, FC, zonas (5 faixas por %FCmáx, calculadas automaticamente e editáveis), potência, cadência e métricas de forma | [V] https://support.apple.com/guide/watch/workout-views-and-running-metrics-apd1f24d4d35/watchos . As zonas exigem data de nascimento no Saúde |
| **Nike Run Club** | Distância, pace médio, tempo total, calorias, cadência, splits por km | [V2] https://www.makeuseof.com/beginners-guide-using-nike-run-club-iphone/ |
| **Coros** | Training Load por atividade com FC, classificado em Baixa/Média/Alta numa escala pessoal; Base Fitness (média móvel de 42 dias); status Otimizado/Mantendo/Diminuindo pela razão carga recente ÷ base | [V2] https://support.coros.com/hc/en-us/articles/360061452651-COROS-Fitness-Metrics-Explained ; https://coros.com/stories/coros-metrics/c/training-load |
| **Polar Flow** | Running Index (estimativa de VO2) calculado a cada corrida; tendência pela média ponderada de 4 semanas; normas por idade e sexo | [V] https://support.polar.com/en/support/tips/Running_Index_feature |
| **Runna** | Splits pós-corrida com +/− (que **não** são comparação com o pace alvo); "Pace Insights" compara os paces dos treinos de velocidade com os prescritos e sugere ajuste | [V2] https://www.runningwestwardho.co.uk/post/runna-post-run-stats-explained |

**Tendência 2025–2026:** um resumo em linguagem natural no topo (Strava Athlete Intelligence) e a carga contextualizada pelo histórico (média de 3 semanas no Strava, 42 dias no Coros, 4 semanas no Polar). Isso reforça a recomendação de um bloco de insight textual com regras determinísticas. Se um dia o texto for gerado por IA, ele deve passar por Edge Function, conforme o CLAUDE.md.

**Ordem recomendada para o Paceless:**
1. Mapa
2. Cartões principais
3. Insight em texto
4. Splits
5. Gráfico de pace e elevação
6. FC e zonas
7. Melhores esforços
8. Seção "Ver mais" com GAP, cadência, carga, desacoplamento e VO2máx

---

## 2. Métricas: cálculo, ressalvas e regra de exibição

### 2.1 Pré-processamento do GPS [GPS]
- Descartar pontos com accuracy horizontal > 20–25 m. [NV: limiar de prática; nenhum fabricante publica o seu]. No Android, `getAccuracy()` é o raio de 68% de confiança. [NV: doc Android não lida nesta revisão]
- O Strava liga os pontos de GPS em linha reta e oferece "Correct Distance", que remove outliers. Pontos "presos" fazem a distância parar de crescer. [V] https://support.strava.com/en-us/articles/15401893-how-distance-is-calculated
- A distância por GPS assume superfície plana; o ganho vertical não entra na distância. [V] (mesma fonte)
- Para o pace instantâneo, usar janela de 10–30 s com mediana. Rejeitar velocidade > 7 m/s ou aceleração > 3 m/s². [NV: heurística de engenharia]

### 2.2 Tempo em movimento × tempo total [GPS]
- **Strava:** "relies on a speed threshold to determine whether or not you are resting", sem divulgar o valor. Em corridas gravadas pelo app, usa o **acelerômetro** para detectar corrida. Respeita pausas (automáticas ou manuais) do arquivo. Prioriza tempo em movimento e pace sobre ele, **exceto** em provas, segmentos e best efforts, que usam tempo total. [V] https://support.strava.com/en-us/articles/15401804-moving-time-speed-and-pace-calculations
- **Glossário Strava:** o tempo em movimento vale para todas as corridas; sem pausa no dispositivo, o repouso é detectado pelo GPS; o tempo total inclui paradas e pausas. [V] https://support.strava.com/hc/en-us/articles/216917157
- O limiar de "mais rápido que 30 min/milha" (≈ 0,89 m/s ≈ 18:38/km) é [NV]. Uma engenharia reversa da comunidade sugere ~0,18 m/s, com base em apenas 2 corridas. [NV] https://forum.intervals.icu/t/make-the-moving-time-speed-threshold-configurable-auto-pauses-not-detected-for-samsung-health-sync-activities/130992
- Post antigo do Strava: trechos abaixo do limiar por mais de **15 s** são removidos como repouso. [NV: o Medium bloqueou a leitura] https://medium.com/strava-engineering/improving-auto-pause-for-everyone-13f253c66f9e
- **Garmin:** o campo "Time – Elapsed" inclui o tempo pausado [V: manual Edge 1040]. O Auto Pause tem modo "parado" ou velocidade personalizada; não há tempo de transição publicado [V2: fórum, resposta da equipe Garmin].
- **Recomendação Paceless:** contar como parado quando a velocidade suavizada ficar < 0,9 m/s por ≥ 10–15 s. Isso fica alinhado ao 30 min/milha e aos 15 s. Se houver passos (pedômetro), a ausência de passos confirma a parada, imitando o uso de acelerômetro do Strava. Melhores esforços usam tempo total. ⚠ Guardar eventos de pausa.

### 2.3 Splits por km [GPS]
- Interpolar o instante exato de cada km. Mostrar o último split parcial com pace normalizado.
- **Negative split:** 2ª metade ≥ 2% mais rápida. **Consistência:** CV do pace dos splits (< 3% muito constante; 3–6% constante; > 8% variável). [NV: limiares propostos por nós, sem fonte]

### 2.4 Elevação [ALT]
- Preferir o barômetro. Com GPS, suavizar e aplicar histerese de 3–5 m, ou corrigir por modelo de terreno. [NV: prática de mercado; artigo do Strava sobre correção de elevação não lido]
- O Polar usa altitude barométrica para corrigir o Running Index em subidas e descidas. [V]

### 2.5 GAP [GPS][ALT]
- **Minetti et al. 2002**, J Appl Physiol 93:1039–1046 [V]. Texto lido via cópia: https://www.skyrunning.com/wp-content/uploads/2020/05/Scientific-Research.pdf ; DOI: https://journals.physiology.org/doi/full/10.1152/japplphysiol.01177.2001
  - Polinômio (i = inclinação decimal; Cr em J·kg⁻¹·m⁻¹): `Cr(i) = 155,4·i⁵ − 30,4·i⁴ − 43,3·i³ + 46,3·i² + 19,5·i + 3,6`
  - Dados medidos: 10 corredores em esteira, inclinação de −0,45 a +0,45. No plano, Cr = 3,40 ± 0,24, independente da velocidade. O mínimo foi 1,73 ± 0,36 em **−0,20**; em +0,45, 18,93; em −0,45, 3,92.
  - Fator GAP: `v_plano = v · Cr(i)/Cr(0)`, com Cr(0) = 3,6 do polinômio.
- **Strava 2017:** modelo empírico por equivalência de FC (≈ 240 mil atletas, ≈ 6 milhões de corridas). Dá menos "bônus" nas descidas íngremes, com mínimo ≈ −9% contra ≈ −18% do modelo antigo. [NV: post bloqueado; dados de resumo de busca] https://medium.com/strava-engineering/an-improved-gap-model-8b07ae8886c3
  - A engenharia reversa confirma qualitativamente: mais crédito em descidas leves e menos esforço atribuído às subidas que o Minetti. Não publica coeficientes. [V] https://aaron-schroeder.github.io/reverse-engineering/grade-adjusted-pace.html
- O glossário do Strava diz que o GAP não considera terreno nem dificuldade técnica da descida. [V]
- **Recomendação:** usar Minetti com inclinação limitada a ±0,45 (faixa validada) em janelas ≥ 50–100 m. Na descida, considerar uma curva achatada tipo Strava. Mostrar o GAP só se o ganho for ≥ 10 m/km. [NV: limiar nosso]

### 2.6 Cadência [CAD]
- Passos/min = passos ÷ tempo em movimento. Faixa recreativa de 150–180 spm. Aumentar 5–10% reduz a carga no joelho e no quadril (Heiderscheit 2011). [NV: artigo não lido nesta revisão] https://pubmed.ncbi.nlm.nih.gov/20581720/
- ⚠ Precisa da série de passos. Ocultar se a cobertura for < 60%.

### 2.7 FCmáx e zonas [FC][PERFIL]
- **Tanaka:** 208 − 0,7 × idade (meta-análise de 351 estudos, 18.712 pessoas). [NV: original bloqueado] https://pubmed.ncbi.nlm.nih.gov/11153730/
- **Validação em maratonistas recreacionais (n = 180):** [V] https://pmc.ncbi.nlm.nih.gov/articles/PMC5862813/
  - Homens: Tanaka sem diferença significativa da FCmáx medida (1,6 bpm). Fox (220 − idade) subestimou em ~3 bpm.
  - Mulheres: ambas superestimaram em ~5 bpm.
  - O desvio-padrão da FCmáx medida foi ~10 bpm, então o erro individual pode ser grande.
- **Recomendação:** padrão Tanaka; substituir pela maior FC observada e válida; permitir edição. Aviso: "estimativa, pode variar ±10 bpm". O Apple também calcula zonas por %FCmáx automaticamente e permite edição manual. [V]
- **Zonas %FCmáx:** 50–60 / 60–70 / 70–80 / 80–90 / 90–100%. São as mesmas faixas do TRIMP de Edwards. [V2]
- **Karvonen:** FCrep + % × (FCmáx − FCrep). ⚠ precisa da FC de repouso. O Polar recomenda configurar FCmáx e FC de repouso para melhorar a precisão. [V]
- **LTHR (Friel):** limiar = FC média dos últimos 20 min de um teste de 30 min. [NV: artigo da TrainingPeaks não lido nesta revisão]
- Tempo em zona: somar Δt entre amostras, com Δt limitado a 5–10 s. [NV: heurística]

### 2.8 Carga / TRIMP [FC]
- **Banister** [V2] https://www.agoncalc.it/en/trimp/
  - Fórmula: `TRIMP = D(min) · HRr · A · e^(B·HRr)`, com `HRr = (FCmédia − FCrep)/(FCmáx − FCrep)`.
  - Constantes: homens A = 0,64, B = 1,92; **mulheres A = 0,86, B = 1,67**.
  - Morton, Fitz-Clarke e Banister (1990) imprimem só os expoentes. A origem de 0,64/0,86 é atribuída a um capítulo de Banister de 1991, não acessível. ⚠ precisa de sexo e FC de repouso.
  - Melhor calcular por amostra (somatório) do que pela média da sessão, que perde as flutuações de treinos intervalados. [V2]
- **Edwards:** soma dos minutos em 50–60/60–70/70–80/80–90/90–100% da FCpico × 1…5. Tempo abaixo de 50% não conta. [V2, via texto integral de Foster 2001]
- As três escalas (Banister, Edwards, Lucia) estão em unidades arbitrárias e **não são comparáveis entre si**. [V2]
- **Session-RPE (Foster 2001):** RPE × minutos. É a alternativa sem FC; o Strava também aceita Percepção de Esforço. [V Strava; NV artigo de Foster] ⚠ campo novo.
- **Contexto (mercado):** comparar com a média das últimas 3 semanas (Strava) ou com a base de 42 dias (Coros). [V/V2]

### 2.9 Desacoplamento aeróbico (Pa:HR) [FC][GPS] [V] https://www.trainingpeaks.com/blog/aerobic-endurance-and-decoupling/
- **Cálculo:** compara a 1ª e a 2ª metade de um esforço **estável**, excluindo aquecimento e desaquecimento. EF = velocidade/FC; desacoplamento = (EF1 − EF2)/EF1 × 100.
- **Faixas:**
  - < 5%: boa resistência aeróbica.
  - 5–10%: limitação moderada ou fadiga.
  - > 10%: esforço acima do limiar aeróbico, ou falta de resistência.
- **Duração de referência para corrida:** 1–2 h no limiar aeróbico. Calor, desidratação e fadiga elevam o valor.
- **Recomendação:** mostrar só para corrida contínua de ≥ 45–60 min, com CV do pace < 10%. Mostrar com aviso abaixo de 1 h. [NV: adaptação nossa]

### 2.10 VO2máx estimado [FC][GPS][PERFIL]
- **Firstbeat/Garmin** [V] (PDF lido): https://www.firstbeat.com/wp-content/uploads/2017/06/white_paper_VO2max_30.6.2017.pdf
  - Passos:
    1. Pegar a idade (no mínimo).
    2. Registrar FC e velocidade.
    3. Segmentar a atividade por faixas de FC e calcular a confiabilidade de cada segmento.
    4. Usar os segmentos mais confiáveis com regressão FC×velocidade, extrapolada à FCmáx.
  - Exclui: terreno mole, descida íngreme, semáforo (velocidade 0 com FC alta) e drift cardíaco em treinos longos.
  - Precisão na corrida: MAPE ~5%; 2.690 corridas de 79 corredores; a maioria com erro < 3,5 ml/kg/min. 75% dos treinos geram estimativa após **2 km**.
  - Erro da FCmáx: FCmáx 15 bpm abaixo da real → ~9% de erro; 15 bpm acima → ~7%. Com a FCmáx real conhecida, o erro cai para ~5%.
- **Polar Running Index** [V]: exige FC, velocidade > 6 km/h e ≥ 12 min. Tolera até 2 paradas breves. Interpretar pela tendência de 4 semanas.
- **ACSM** [V2]: `VO2 = 3,5 + 0,2·v + 0,9·v·inclinação` (v em m/min), válida para v > 134 m/min em estado estável. Superestima ~15% em atletas e não foi desenhada para VO2máx. Por isso, usar só como componente, com %FCR (Swain), e mostrar em faixa ("~44"). https://www.hippokratia.gr/images/PDF/17-2/Hippokratia_2_2013_136.pdf
- **Recomendação:** adotar os requisitos do Polar como mínimo (≥ 12 min com FC, > 6 km/h) e os filtros da Firstbeat. Mostrar como tendência. Esconder para iniciantes no MVP.

### 2.11 Calorias [PERFIL][FC]
- **Keytel et al. 2005**, J Sports Sci 23(3):289–297 [V] (texto lido): https://roberttayloronline.com/content/docs/health-fitness/EnergyExpenditurePrediction.pdf
  - Sem VO2máx (EE em kJ/min; dividir por 4,184 para kcal/min):
    - Homens: `−55,0969 + 0,6309·FC + 0,1988·peso + 0,2017·idade`
    - Mulheres: `−20,4022 + 0,4472·FC − 0,1263·peso + 0,074·idade`
    - R² = 73,4%.
  - Com VO2máx: `EE = −59,3954 + sexo·(−36,3781 + 0,271·idade + 0,394·peso + 0,404·VO2máx + 0,634·FC) + (1−sexo)·(0,274·idade + 0,103·peso + 0,380·VO2máx + 0,450·FC)`, com sexo = 1 para homem. R² = 83,3%.
  - Amostra: 115 pessoas que se exercitam regularmente, 18–45 anos, 47–120 kg. A relação FC×gasto só é linear entre **~90 e 150 bpm** ("flex HR").
- **Sem FC:** ACSM (v > 134 m/min) ou ~1 kcal/kg/km [NV: regra prática]. A ACSM tende a superestimar. [V2]
- **Recomendação:** usar Keytel só em amostras com FC ≥ 90 bpm. Abaixo disso, ou sem FC, usar a ACSM ou kcal/kg/km. Rótulo "estimativa". ⚠ precisa de peso e sexo.

### 2.12 Melhores esforços [GPS][HIST]
- Janela deslizante sobre a distância interpolada. **Usar tempo total (elapsed)**, como o Strava faz em best efforts. [V]
- Só com GPS bom no trecho: sem saltos > 50 m e sem lacunas > 10 s. [NV: heurística]

### 2.13 Qualidade da FC
- Descartar FC < 40 ou > 220 e saltos > 30 bpm em 2 s. Ocultar métricas de FC se a cobertura for < 70% ou a mediana de Δt for > 15 s. [NV: heurísticas nossas]
- A Firstbeat descarta segmentos com drift e paradas. A precisão do VO2 depende da FCmáx correta. [V]

---

## 3. Regras de exibição

| Métrica | Mostrar quando | Base |
|---|---|---|
| Distância/pace | ≥ 70% dos pontos com accuracy ≤ 25 m; senão, selo "GPS fraco" | NV (heurística) |
| Tempo em movimento | sempre, junto com o tempo total | V (Strava) |
| Elevação | barômetro, ou GPS suavizado | NV |
| GAP | ganho ≥ 10 m/km | NV |
| Cadência | cobertura ≥ 60% | NV |
| Zonas/TRIMP | cobertura de FC ≥ 70% e FCmáx definida | NV |
| Desacoplamento | contínuo, idealmente ≥ 60 min | V (TrainingPeaks), adaptado |
| VO2máx | FC, ≥ 12 min, > 6 km/h, segmentos estáveis | V (Polar/Firstbeat) |
| Calorias (Keytel) | FC entre 90 e 150 bpm, ou com cautela acima disso; peso conhecido | V (Keytel) |
| Melhores esforços | trecho com GPS bom; tempo total | V (Strava) e NV |

---

## 4. Textos "o que significa" (PT-BR, para a UI)

- **Tempo em movimento:** "Tempo em que você estava de fato correndo. Paradas no semáforo não contam."
- **Tempo total:** "Do início ao fim, incluindo paradas."
- **Pace:** "Quantos minutos você leva para correr 1 km. Quanto menor, mais rápido."
- **Splits:** "Seu tempo em cada quilômetro. Ajuda a ver se você manteve o ritmo."
- **Negative split:** "Você correu a segunda metade mais rápido que a primeira — sinal de boa estratégia."
- **Ganho de elevação:** "Soma de todas as subidas do percurso."
- **Pace ajustado (GAP):** "Seu ritmo equivalente se o percurso fosse plano. Mostra o esforço real nas subidas e descidas. Não considera terreno irregular."
- **Cadência:** "Passos por minuto. Passos um pouco mais curtos e frequentes costumam reduzir o impacto."
- **Frequência cardíaca média:** "Quantas vezes seu coração bateu por minuto, em média."
- **Zonas de FC:** "Faixas de intensidade baseadas na sua frequência máxima. Zonas 1–2: leve, dá pra conversar. Zona 3: moderado. Zonas 4–5: forte, só por pouco tempo."
- **FC máxima estimada:** "Calculada pela sua idade. Pode variar uns 10 batimentos para mais ou para menos. Se souber a sua, ajuste no perfil."
- **Carga do treino:** "Quanto esse treino pesou para o corpo, juntando duração e intensidade. Compare com as suas últimas semanas."
- **Desacoplamento:** "Compara seu ritmo e seus batimentos no começo e no fim de um treino constante. Abaixo de 5% indica boa resistência aeróbica. Calor e cansaço aumentam esse número."
- **VO2máx estimado:** "Estimativa da sua capacidade aeróbica. Acompanhe a tendência ao longo das semanas, não o número de um dia."
- **Calorias:** "Estimativa da energia gasta no exercício, com base no seu peso e nos seus batimentos."
- **Aviso geral:** "Valores estimados a partir dos sensores. Podem variar."

### Iniciante × avançado
- **Iniciante:** distância, tempo, pace, splits, mapa, calorias, conquistas, zonas simplificadas (leve/moderado/forte) e 1 insight textual.
- **Avançado ("Ver mais"):** GAP, cadência, carga contra a média de 3–4 semanas, desacoplamento, VO2máx e best efforts.

---

## 5. Catálogo de insights textuais (regras)
1. Negative split ou positive split.
2. Consistência do ritmo.
3. Recorde pessoal em best effort. [HIST]
4. Mais longo até hoje. [HIST]
5. Treino leve (≥ 70% do tempo nas zonas 1–2).
6. Carga ±25% em relação à média de 3 semanas. [HIST]
7. Desacoplamento < 5% ou > 10%.
8. Subida mais difícil (split com maior ganho, mostrando o GAP).
9. Comparação com a mesma rota. [HIST]

---

## 6. Dados que o Paceless pode não armazenar (⚠)
- Série de GPS com accuracy e altitude por ponto.
- Fonte da altitude.
- Eventos de pausa.
- Série de FC com timestamp e origem.
- Série de passos.
- Perfil: data de nascimento, sexo, peso, FC de repouso, FCmáx manual.
- RPE pós-treino.

---

## 7. Fontes e status

| Fonte | Status |
|---|---|
| Minetti 2002 (texto via skyrunning.com) | V |
| Keytel 2005 (texto via roberttayloronline.com) | V |
| Firstbeat VO2máx white paper (PDF) | V |
| Firstbeat Training Effect white paper (PDF): escala 1,0–1,9 Minor / 2,0–2,9 Maintaining / 3,0–3,9 Improving / 4,0–4,9 Highly Improving / 5,0 Overreaching; TE aeróbico = pico de EPOC modelado pela FC — https://www.firstbeat.com/wp-content/uploads/2015/10/FFW609US05-171.pdf | V |
| Tanaka vs Fox em maratonistas (PMC5862813) | V |
| Tanaka 2001 original | NV (PubMed bloqueado) |
| Strava: tempo em movimento, glossário, distância, Relative Effort, Athlete Intelligence | V |
| Strava GAP 2017 e post sobre auto-pause (Medium) | NV (403) |
| Engenharia reversa do GAP do Strava (aaron-schroeder) | V |
| Polar Running Index | V |
| TrainingPeaks: desacoplamento | V |
| TRIMP Banister/Edwards (agoncalc.it, com notas de verificação do texto integral) | V2 |
| ACSM (Hippokratia 2013 e outros) | V2 |
| Coros (suporte e blog oficial, via busca) | V2 |
| Nike Run Club, Runna (blogs) | V2 |
| Manual Garmin / Apple Support | V (trechos via busca e páginas oficiais) |
| Garmin Training Effect (página de tecnologia) | NV (conteúdo não renderizou) |
| Friel LTHR, Heiderscheit 2011, Foster 2001 (session-RPE), Seiler 80/20 | NV |
