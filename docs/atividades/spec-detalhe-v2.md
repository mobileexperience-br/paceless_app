# Detalhe da atividade v2: spec final

Síntese de três propostas (story, scrub, coach) e três julgamentos. **Base: "story"**, a narrativa de cima para baixo. Dois dos três juízes escolheram essa base, e ela é a que melhor encaixa no código atual. Dela vêm o hero com ribbon, os destaques clicáveis, os chips de seleção única, os cartões com resumo e a nota de fonte. Do **coach** vêm o veredito do plano logo abaixo do hero, as barras coloridas pela faixa-alvo, a agregação por km, os marcadores de volta, a evolução nos recordes e o texto de insight com ação. Do **scrub** vêm o estado único de km selecionado, a acessibilidade "adjustable", a regra "layout vem do dado, não da fonte", o "nunca mostrar 0 como valor real" e a divisão de arquivos.

Fica de fora: eixo duplo, zoom, toggle km|tempo, carrossel horizontal, toast de troca de chip e o modo iniciante/avançado como preferência de perfil.

## 1. Objetivos

1. Responder em menos de 3 segundos a três perguntas: *como foi* (hero), *cumpri o treino?* (veredito) e *o que isso quer dizer* (destaques).
2. Mostrar todo o dado disponível **sem tabs nem navegação aninhada**. As métricas dividem um mesmo canvas e o detalhe fica em cartões que abrem no lugar.
3. Usar a mesma tela para corrida Garmin densa, corrida gravada no app e resumo do HealthKit, sem buracos e sem zeros falsos.
4. Nenhuma biblioteca nova. **`react-native-gesture-handler` NÃO está no `package.json`**: o package.json tem só reanimated 4.7.1 e svg 15.16.0.
5. Arquivos com no máximo 200 linhas, sem comentários e estilo só por tokens.

## 2. Hierarquia: o que aparece sem rolar (~640 pt, tab bar visível)

```
+--------------------------------------+
| <                                    |  ScreenHeader
| [icon] Rodagem leve 8 km             |  title1
| ter, 16 dez · 06:12 · Garmin FR265   |  caption / textSecondary
|                                      |
|  8,02 km     42:10      5:16 /km     |  metricHero x3
|  distância   tempo mov. ritmo médio  |  label
|  ----------------------------------  |  hairline
|  148 bpm · 412 kcal · 172 spm        |  ribbon (0..4 valores)
|                                      |
| +- [CircleCheck] Treino cumprido --+ |  PlanVerdictCard (radius xl)
| | ━━━━━━━━━━━━━━━━━━━━━░░░░  83%   | |  barra de aderência
| | Alvo 5:10–5:30 · Z2              | |
| | Real 5:16 · 87% em Z2            | |
| | [TrendingUp] 2ª metade 12 s/km   | |  destaques (até 3) dentro do card
| |   mais rápida                    | |
| | [Award] Melhor 5 km do mês       | |
| +----------------------------------+ |
+--------------------------------------+
```

O veredito e os destaques ficam **num só cartão**, então o fold tem 2 blocos (hero e cartão) em vez de 3. Sem plano, o cabeçalho do cartão vira "Comparado às suas últimas corridas" (seção 3.2). Se não houver veredito nem destaque, o cartão não é renderizado.

## 3. Seções em ordem

| # | Seção | Padrão | Aparece quando |
|---|---|---|---|
| 1 | Header + Hero + Ribbon | aberto | sempre |
| 2 | Resumo (veredito + destaques) | aberto | há veredito ou ≥1 destaque |
| 3 | Mapa | aberto | **fase 3** (chave do Google Maps) |
| 4 | Análise por km | aberto | há ≥2 km com dados por km |
| 5 | Zonas | aberto, compacto | há FC com zonas |
| 6 | Esforço | fechado | há FC em stream ou RPE |
| 7 | Ritmo detalhado | fechado | ≥1 campo |
| 8 | Recordes e evolução | fechado | best effort ou histórico ≥3 |
| 9 | Movimento e ambiente | fechado | ≥1 campo |
| 10 | Fonte e limitações | nota de rodapé | sempre |

### 3.1 Header, Hero e Ribbon

- **Hero:** distância, tempo em movimento (ou o tempo total, quando o tempo em movimento não for confiável) e ritmo médio. Na esteira ou sem GPS, o ritmo dá lugar à **FC média**.
- **Ribbon:** uma linha `caption` com 0 a 4 valores, nesta prioridade: FC média, desnível +, cadência, kcal. Os valores são unidos por " · " e não ficam slots vazios.
- O count-up e o Reveal atuais continuam, e são desligados com movimento reduzido.

| Dado | Garmin | App | HealthKit/HC |
|---|---|---|---|
| distância, tempo, ritmo | sim | sim | sim |
| tempo em movimento | `movingDuration` (verificar) | calculado por paradas | não |
| FC média | sim | só com cinta BLE | às vezes |
| desnível | barométrico | GPS (ruidoso) | não |
| cadência / kcal | sim | cadência não / kcal estimada | kcal às vezes |

### 3.2 Resumo: veredito e destaques

**Com plano** (`user_plan_workout_id` preenchido):

- Status `Cumprido` / `Parcial` / `Fora do alvo`, com o ícone `CircleCheck` / `CircleDashed` / `CircleAlert` mais texto. A cor nunca aparece sozinha.
- Barra de aderência = % de km (ou de blocos, em treino intervalado) dentro da faixa-alvo de ritmo. Anima com `barDuration`.
- Linhas "Alvo" e "Real" mostram ritmo e zona.
- **Regra provisória até o Pedro definir** (questão Q1):
  - Cumprido: aderência ≥ 80% e distância ≥ 90% do previsto.
  - Parcial: aderência entre 50% e 79%, ou distância entre 70% e 89%.
  - Fora do alvo: qualquer outro caso.

**Sem plano:**

- O cartão se chama "Comparado às suas últimas corridas".
- O alvo é a média das últimas 5 corridas semelhantes: mesma faixa de distância (±20%) dentro de 90 dias.
- O status é neutro (sem "cumprido"). Exemplo: "4 s/km mais rápido que sua média".
- Com menos de 3 corridas semelhantes, o bloco de comparação some e ficam só os destaques.

**Destaques:** de 0 a 3, gerados pelas regras da seção 6.

- Tocar num destaque rola até a evidência (via `scrollTo`), seleciona o km relacionado e dispara um pulso de destaque de 600 ms.
- Tocar no veredito rola até a Análise por km e marca os km fora do alvo.

### 3.3 Mapa (fase 3)

- Cartão 16:9 com `radius xl`, mostrando a rota e pins de km. Ele reage ao km selecionado.
- Até a chave existir, o cartão **não é renderizado** e não há placeholder. A posição dele já fica reservada na ordem das seções.

### 3.4 Análise por km: o núcleo e a resposta às "tabs e mais tabs"

```
+- Análise por km ------------------------+
| (Ritmo) (FC) (Cadência) (GAP) (Potência)|  chips, seleção única, scroll horiz.
|  ▇ ▇ ▆ ▇ ▅ ▇ ▇ ▃     ┄┄ faixa-alvo ┄┄   |  barras por km
| ░░▒▒▓▓▓▒▒░░░  elevação ao fundo         |
| 1  2  3 ¦4  5  6 ¦7  8 km  (¦ = volta)  |
| km 5 · 5:02/km · 152 bpm · 174 spm · +8 m|  linha de leitura (km selecionado)
+-----------------------------------------+
| [Parciais km | Voltas]   (só se houver voltas)
| km  ritmo   barra        FC           |  tabela sincronizada ao chip
| 1   5:31    ███████      141          |
| 7   4:58    █████████ [Zap] mais rápido|
+-----------------------------------------+
```

- **Um canvas com barras por km**, a elevação (`chartElevation`) sempre ao fundo e a faixa-alvo do plano como banda translúcida. A faixa-alvo só aparece no chip Ritmo e só quando há plano.
- **Chips de seleção única**, que funcionam como filtro e não como navegação:
  - Trocar de chip troca só a série e o token de cor (`chartPace`, `chartHeartRate`, `chartCadence`, ...), com um cross-fade de 240 ms.
  - Chip sem dado não existe; nunca aparece desabilitado.
  - Quando sobra 1 chip, a fileira some e o título vira "Ritmo por km".
- **Cor das barras:**
  - Com plano: `primary` dentro da faixa e `zone4` fora dela.
  - Sem plano: cor do token da métrica. O km mais rápido leva o ícone `Zap` e o texto "mais rápido".
- **Seleção de km** (estado único `selectedKm`): vem do toque numa barra, numa linha da tabela, num destaque, no veredito ou num recorde. A linha de leitura mostra **todas** as métricas daquele km, então não é preciso uma seção por métrica. O háptico é leve.
- **Voltas manuais:** marcadores verticais tracejados. O toggle "Parciais km | Voltas" fica no cabeçalho da tabela e só aparece quando existem voltas.
- **A tabela segue o chip ativo:** a coluna de valor alterna entre ritmo, FC, cadência, GAP e potência.
- **Fase 2:** arrastar para fazer scrub (seção 7).

| Chip | Garmin | App |
|---|---|---|
| Ritmo | sim | sim |
| FC | sim | só com cinta BLE |
| Cadência | sim | não |
| GAP | só com altitude barométrica | não (altitude GPS) |
| Potência | só se o campo for verificado | não |

### 3.5 Zonas

- Uma barra empilhada horizontal Z1–Z5 de FC, com o rótulo "Z1..Z5" no texto. Quando há plano, a zona-alvo vem contornada.
- As zonas de ritmo Z1–Z6 aparecem como uma segunda barra logo abaixo, só se existirem. Isso não é toggle.
- Tocar na barra expande os `ZoneBars` atuais, com os tempos de cada zona.

### 3.6 Cartões que abrem e fecham (de 6 a 9)

Usam o visual do `DetailSection` mais um `ChevronDown`. Fechado, cada um mostra **um resumo de uma linha que já responde a pergunta**. O conteúdo só monta quando o cartão é aberto.

| Cartão | Resumo fechado | Aberto |
|---|---|---|
| Esforço (`HeartPulse`) | "Z2 dominante · deriva 3,1%" | AreaChart de FC, deriva Pa:HR com "o que significa", FC média/máx, esforço percebido |
| Ritmo detalhado (`Gauge`) | "Mais rápido 4:48 · 2 paradas" | tempo em movimento vs. total, paradas, melhor km, GAP médio, ritmo médio/máx |
| Recordes e evolução (`Trophy`) | "Melhor 5 km do mês" | best efforts (1/5/10 km) com ▲▼ vs. o recorde anterior, sparkline das últimas 8 corridas semelhantes (ritmo na mesma FC) |
| Movimento e ambiente (`Footprints`) | "172 spm · 21 °C" | cadência média/máx, passada, potência, temperatura, kcal, passos, dinâmica de corrida (fase 4) |

- O estado aberto/fechado **não é persistido na v2.0**, para evitar um salto de layout por leitura no AsyncStorage. Em vez disso, a telemetria (Supabase) registra `activity_detail_section_expanded`, e os cartões mais abertos são promovidos depois.
- Recordes e evolução: a sparkline fica oculta quando o histórico tem menos de 3 corridas.

### 3.7 Fonte e limitações (rodapé)

- Uma linha em `caption` com o dispositivo e a origem, mais as limitações do dado. Exemplos: "Altitude por GPS: GAP indisponível". "Resumo importado: sem gráficos por km".

## 4. Estados vazios e parciais

Regra geral: **o layout vem do dado presente, nunca do tipo de fonte.** Seção sem nenhum campo retorna `null`, e um campo ausente ou não verificado nunca aparece como 0.

| Caso | Comportamento |
|---|---|
| Garmin completo | Todas as seções; 5 chips |
| App, sem cinta | Ritmo sozinho ("Ritmo por km", sem chips); sem Zonas nem Esforço; rodapé "Altitude por GPS" |
| App com cinta BLE | Chips Ritmo e FC; aparecem Zonas e Esforço |
| Garmin só resumo / HealthKit / HC | Hero, ribbon, Resumo (comparação e recordes vindos do histórico) e rodapé "Resumo importado: sem gráficos por km". Sem seção 4 |
| Sem plano e sem histórico ≥3 | O Resumo mostra só os destaques; sem nenhum, o cartão some |
| < 2 km ou < 2 min de amostras | Sem Análise por km |
| Carregando | `DetailSkeleton` no formato hero, cartão e gráfico |
| Erro | `EmptyState` com "Tentar novamente" |

## 5. Dados por seção: o que já existe

O que a fase 1 usa: os streams atuais (distance_m, pace, hr, cadence, altitude), os splits, as zonas de FC, os laps da Garmin, `user_plan_workout_id` com o alvo do treino, e o histórico de atividades do usuário. Os campos Garmin ainda **não verificados** (`movingDuration`, potência, temperatura) ficam ocultos até serem conferidos num payload real (questão Q4).

## 6. Insights: motor determinístico, no client, sem IA

O motor é uma função pura em `lib/activityInsights.ts` (entrada: activity, streams, splits, plano, histórico; saída: `Insight[]`). Ela pode migrar depois para uma Edge Function e ser gravada em `activities`. Qualquer texto gerado por IA no futuro passa **só** por Edge Function.

**Ranking:** PR > desvio do plano > pacing > fisiologia. No máximo 3 insights e no máximo 1 por categoria. O texto é neutro, sem julgar iniciante, e traz uma ação concreta quando fizer sentido.

| # | Regra | Fórmula / limiar | Texto (PT-BR) |
|---|---|---|---|
| R1 PR | best effort de 1/5/10 km na corrida < melhor marca dos últimos 30 dias (ou do ano) | diferença ≥ 1 s; histórico ≥ 3 corridas com a distância | "Seu melhor {d} km dos últimos {30 dias\|do ano}: {t}, {Δ} s mais rápido." |
| R2 Plano no alvo | aderência ≥ 80% | plano vinculado | "Você ficou no ritmo-alvo em {n} de {N} {km\|tiros}." |
| R3 Plano rápido demais | ritmo médio < limite inferior do alvo − 10 s/km em treino leve/regenerativo | tipo ∈ {leve, regenerativo, longão} | "Você correu {Δ} s/km mais rápido que o alvo. Era um dia leve: na próxima, segure mais." |
| R4 Queda no fim | último bloco/km > alvo + 8 s/km e os anteriores dentro | intervalado | "O último {tiro\|km} caiu {Δ} s. Na próxima, comece o 1º {Δ/3} s mais lento." |
| R5 Split negativo | ritmo da 2ª metade − ritmo da 1ª metade ≤ −5 s/km | distância ≥ 3 km, paradas < 10% do tempo | "Segunda metade {Δ} s/km mais rápida: split negativo bem executado." |
| R6 Ritmo estável | CV do ritmo por km ≤ 4% | ≥ 4 km | "Ritmo estável: variação de só {cv}% entre os km." |
| R7 Deriva cardíaca | Pa:HR = (ritmo/FC na 2ª metade ÷ ritmo/FC na 1ª metade − 1) × 100 > 5% | ≥ 20 min de FC contínua, sem intervalado | "Sua FC subiu {d}% com ritmo estável na 2ª metade: sinal de fadiga ou calor. Hidrate melhor e segure o ritmo." |
| R8 Base aeróbica | deriva ≤ 3% e ≥ 70% do tempo em Z1–Z2 | ≥ 30 min | "FC estável e {p}% em Z2: boa base aeróbica." |

Usar a mediana em vez da média para filtrar o ruído de GPS. O GAP e a deriva só são calculados com dados confiáveis: altitude barométrica e FC sem buracos maiores que 30 s. Cada regra terá teste por fonte (Garmin, app, resumo).

## 7. Interação

- Os controles são três: **chips, toque para selecionar km e expansores.** Não há tabs, segmented controls nem telas novas. A única exceção é "Parciais km | Voltas", que é condicional.
- `selectedKm` é um estado único da tela. Escrevem nele: barras, linhas da tabela, destaques, veredito, recordes e (na fase 3) o mapa.
- Cada mudança de km dispara um háptico leve (`expo-haptics`, se já estiver instalado; senão, nada).
- **Scrub por arraste (fase 2):** com o sistema de responder do RN, que não exige biblioteca nova. Fluxo:
  1. Long press de 150 ms ativa o scrub.
  2. `onResponderTerminationRequest` retorna false para segurar o scroll.
  3. `onResponderMove` mapeia x → índice de km.
  4. O re-render só acontece quando o km muda, e só na camada do cursor e na linha de leitura.

  Se mesmo assim travar no Galaxy A12, pedir aprovação do gesture-handler.
- O pulso de destaque precisa medir cada seção com `onLayout` e guardar as posições num ref. Uma seção oculta não registra posição, e o destaque dela cai na seção-pai.
- Animação de expansão com Reanimated `Layout` (não `LayoutAnimation`), duração `base` 240.

## 8. Acessibilidade

- **Hero:** um único label. Exemplo: "8,02 quilômetros em 42 minutos, ritmo 5 minutos e 16 por quilômetro".
- **Veredito:** label completo. Exemplo: "Treino cumprido, 5 de 6 tiros no alvo".
- **Chips:** `radiogroup` com `radio` e `accessibilityState.selected`.
- **Expansores:** `button` com `accessibilityState.expanded`.
- **Gráfico:**
  - `accessibilityRole="adjustable"`. Incrementar/decrementar troca o km e anuncia a linha de leitura ("Quilômetro 4: ritmo 5 e 09, FC 152, elevação 31 metros").
  - Também leva um resumo (`accessibilityLabel`): "Ritmo variou de 4:48 a 5:40; mais rápido no km 7".
  - A tabela de parciais é o fallback, lida linha a linha.
- **Movimento reduzido** (`useReducedMotion`): sem count-up, Reveal, cross-fade nem pulso; o estado final aparece direto.
- **Cor nunca sozinha:** cada cor vem com ícone e texto (Z1..Z5, "fora do alvo", "mais rápido").

## 9. Desempenho (7k+ amostras)

- **Agregação por km** (cerca de 42 barras) mais downsampling da elevação (cerca de 60 a 120 pontos; o downsampler atual de ~60 basta). Tudo num único `useMemo` dentro de `useChartSeries`, calculado para todas as métricas ao mesmo tempo. Trocar de chip não recalcula nada.
- O array cru nunca chega ao SVG.
- O scrub e a leitura usam os arrays agregados. Os paths do SVG não re-renderizam durante a seleção; só a camada do cursor redesenha.
- Insights e agregados são calculados uma vez, na função pura.
- Cartões fechados não montam gráfico.
- **Divisão de arquivos** (≤ 200 linhas cada): `KmChart`, `KmChartCursor`, `MetricChips`, `KmReadout`, `KmSplitsTable`, `useChartSeries`, `PlanVerdictCard`, `InsightList`, `CollapsibleSection`, `lib/activityInsights.ts`, `lib/activityHistoryCompare.ts`.

## 10. Entrega em fases

**Fase 1: dados que já existem, sem gesto de arraste.**

- Hero e ribbon.
- PlanVerdictCard, com a regra provisória e a comparação com o histórico.
- Destaques R1, R2, R5, R6, R7 e R8.
- Análise por km: chips, barras com faixa-alvo, toque para selecionar, tabela sincronizada e voltas.
- Zonas.
- Cartões fechados (de 6 a 9) com os campos já verificados.
- Rodapé.
- Acessibilidade e telemetria de expansão.

**Fase 2: scrub e refinamento.**

- Scrub por arraste via responder, testado no Galaxy A12.
- R3 e R4, depois que o Pedro definir o "cumprido".
- Campos Garmin verificados (tempo em movimento, potência, temperatura) e GAP.
- Promover cartões segundo a telemetria.

**Fase 3: mapa.** Quando houver a chave do Google Maps (pedir aprovação da lib), no slot 3, ligado ao `selectedKm`.

**Fase 4: dinâmica de corrida do FIT.** Oscilação vertical, GCT, equilíbrio e passada, dentro de "Movimento e ambiente".

## 11. Perguntas para o Pedro

Antes, transcrever os áudios dele (`prompt-analise-audios-pedro-detalhes.md`).

1. **Q1:** O que conta como "cumprido" para cada tipo de treino (tiro, longão, leve, regenerativo, fartlek)? Que % de aderência e que tolerância de ritmo valem para cada um?
2. **Q2:** A referência estilo Strava/Garmin (23 seções abertas) é requisito, ou cartões fechados com resumo atendem?
3. **Q3:** O veredito deve aparecer também para corrida livre (comparação com o histórico), ou só com plano?
4. **Q4:** Ele tem um payload Garmin real com `movingDuration` e potência para validarmos?
5. **Q5:** O texto dos insights pode sugerir ação ("na próxima, segure mais"), ou deve ser só descritivo?
6. **Q6:** Quais métricas são prioridade na ribbon para o público dele?
7. **Q7:** Zonas de ritmo Z1–Z6: qual metodologia (limiar, VDOT)?
