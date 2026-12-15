# Detalhe da atividade — spec

Origem: Pedro (14/12/2026) mandou um print da aba Atividades do Paceless e um vídeo (38 s)
de outro app de corrida mostrando a tela de uma corrida. A queixa: ao tocar numa atividade
no Paceless, nada acontece — não existe tela de detalhe.

Áudios do Pedro (`audio_20261214_160658`, `audio_20261214_160743`): **não transcritos**.
Não há modelo do whisper.cpp configurado (`WHISPER_MODEL`), e a instalação do
openai-whisper numa venv temporária com Python 3.14 falhou. Confirmar o conteúdo com o
Pedro ou ouvir antes de aprovar esta spec.

## Estado atual (print do Pedro)

- `app/(app)/(tabs)/activities.tsx` + `components/activities/ActivityRow.tsx`: card com
  ícone, tipo, data, duração, fonte ("Garmin fenix 8") e distância.
- O card **não tem `onPress`**. Não há rota de detalhe. `app/(app)/workout/[id].tsx` é a
  tela de treino ao vivo, não detalhe.
- `app/(app)/workout/summary.tsx` (resumo pós-treino) já tem `StatRow`, `SplitsTable` e
  `HeartRateSummaryCard` — reaproveitáveis.

## Referência (frames do vídeo)

Frames em contact sheets (1 quadro a cada 2 s) em
`/tmp/claude-1000/s/127759449899/scratchpad/pedro_video/sheet_01..03.jpg` (temporário).
Ordem da tela, de cima para baixo:

| # | Seção | Frames (s) | Conteúdo |
|---|-------|------------|----------|
| R1 | Feed → toque no card | 0–4 | Card com distância, ritmo, mapa; toque abre detalhe com skeleton de carregamento |
| R2 | Mapa no topo | 6 | Mapa com rota (laranja), marcador de início, PRs no trajeto; voltar, salvar, menu |
| R3 | Cabeçalho | 6 | Avatar, nome, "Ontem às 06:16 · Plano Piloto, DF", título "Live! Run XP" |
| R4 | Destaque de conquista | 6 | "Seu segundo melhor tempo em 2 milhas! ▼16 s" |
| R5 | Grade 2x3 de métricas | 6 | Distância 4,98 km · Ritmo médio 4:32/km · Tempo 22:38 · Ganho de elevação 43 m · Calorias 416 kcal · FC média 172 bpm |
| R6 | Texto de IA | 6–8 | Resumo em linguagem natural + "Diga mais" |
| R7 | Metadados | 8–10 | Grupo, "Prova", tênis, relógio (Garmin fênix 8), clima |
| R8 | Social | 10 | Kudos, comentar, compartilhar |
| R9 | Previsão de prova | 10 | Tempo previsto de maratona e variação |
| R10 | Condicionamento | 12 | Pontos fitness + mini gráfico |
| R11 | Esforço relativo | 12 | Score 86 contra faixa de 3 semanas |
| R12 | Resultados | 12–14 | Melhores marcas / segmentos / conquistas; lista de PRs (2 mi, 1 mi, 1 km) |
| R13 | Análise do treino | 14–16 | Barras de ritmo por km sobre perfil de elevação cinza |
| R14 | Parciais | 16–18 | Tabela Km · Ritmo · barra horizontal azul · Elev. · FC; última parcial fracionada (0,9) |
| R15 | Ritmo | 18–20 | Gráfico de área (ritmo × km) sobre elevação; ritmo médio, tempo em movimento, tempo decorrido, parcial mais rápida |
| R16 | Ritmo ajustado à inclinação | 20–22 | Mesmo gráfico com GAP; "RAI médio 4:29/km" |
| R17 | Zonas de ritmo | 22–24 | Z1–Z6 barras horizontais com % e faixa de ritmo |
| R18 | Frequência cardíaca | 24–26 | Área vermelha FC × km; FC média 172, máxima 182 |
| R19 | Zonas de FC | 26–28 | Z1–Z5 com %, faixas em bpm, base na FC máxima |
| R20 | Potência | 28–30 | Área roxa; média 499 W, trabalho 677 kJ, máxima 662 W |
| R21 | Cadência | 30–32 | Área magenta; média 176 ppm, máxima 190 ppm |
| R22 | Elevação | 32–34 | Área cinza; ganho 43 m, elevação máxima 1.164 m |
| R23 | Upsell de plano | 34–36 | "Plano de melhoria de 5 km" |

Padrões visuais: fundo branco, títulos de seção em negrito grande com ícone da marca,
pares "rótulo — valor" alinhados à direita, gráficos de área com eixo X em km e a elevação
em cinza ao fundo, cards de IA com borda. Cada seção escondida quando o dado não existe.

## Dados disponíveis no Paceless

`public.activities`: `type`, `started_at`, `ended_at`, `duration_seconds`,
`distance_meters`, `avg_pace_seconds_per_km`, `route` (jsonb `{latitude, longitude,
timestamp}[]`), `splits` (jsonb `{index, meters, seconds}[]`), `avg_heart_rate`,
`max_heart_rate`, `perceived_effort`, `source`, `source_name`, `device_name`,
`user_plan_workout_id` (→ título da sessão do plano), `description`, `distance_unit`.

`public.activity_samples`: `(activity_id, t_offset_s, hr_bpm)` — série de FC da cinta BLE.

Por origem:

| Origem | route | splits | FC média/máx | Série de FC |
|--------|-------|--------|--------------|-------------|
| Paceless (GPS do app) | sim | sim | sim, se cinta | sim, se cinta |
| HealthKit / Health Connect | `null` | `null` | sim | não |
| Garmin / Polar / Coros (webhook) | `null` | `null` | sim | não |

Ou seja: a corrida do print (Garmin fenix 8) hoje tem **só** tipo, data, duração,
distância, ritmo médio, FC média/máx e nome do dispositivo.

`profiles.max_heart_rate` existe (usado nas zonas ao vivo).

## Mapeamento referência → Paceless

Legenda: **A** = disponível já · **D** = derivável de dados guardados · **N** = não disponível.

| Ref | Elemento | Status | Observação |
|-----|----------|--------|------------|
| R1 | Toque abre detalhe | A | Falta só a rota e o `onPress` |
| R2 | Mapa da rota | D (só Paceless) | `route` existe; **precisa de lib** (ver abaixo) |
| R3 | Data/hora, título | A | Título = sessão do plano ou `activityLabels[type]`; local = N |
| R4 | Destaque de recorde | D | Comparar com `achievements` existentes; fase 2 |
| R5 | Distância, ritmo, tempo | A | |
| R5 | FC média | A | |
| R5 | Elevação, calorias | N | Não guardamos altitude nem kcal |
| R6 | Resumo IA | N | Exigiria Edge Function + modelo; fora do escopo |
| R7 | Dispositivo | A | `source_name` / `device_name` |
| R7 | Tênis, clima, local | N | |
| R8, R9, R10, R11, R23 | Social, previsão, fitness, esforço relativo, upsell | N | Fora do escopo |
| R12 | Melhores marcas | D | Fase 2 |
| R13 | Análise do treino | D (só Paceless) | Barras de ritmo por split; sem elevação |
| R14 | Parciais | A (só Paceless) | `SplitsTable` existente; coluna FC = D via `activity_samples`; Elev. = N |
| R15 | Gráfico de ritmo | D (só Paceless) | Ritmo por janela a partir de `route` (timestamp + haversine) |
| R15 | Tempo decorrido vs em movimento | A / D | Decorrido = `ended_at - started_at`; movimento = `duration_seconds` |
| R15 | Parcial mais rápida | A (só Paceless) | min de `splits` |
| R16 | Ritmo ajustado à inclinação | N | Sem altitude |
| R17 | Zonas de ritmo | N | Não há ritmo de referência do usuário |
| R18 | Gráfico de FC | D (cinta) | `activity_samples` |
| R18 | FC média/máx | A | |
| R19 | Zonas de FC | D (cinta) | Série + `profiles.max_heart_rate` |
| R20 | Potência | N | |
| R21 | Cadência | N | |
| R22 | Elevação | N | |
| — | Esforço percebido | A | Já guardado; exibir |

Importante: para atividades de relógio (o caso do Pedro), o detalhe vai ser curto até
começarmos a importar amostras dos provedores (ver Fase 3).

## Plano em fases

### Fase 1 — só dados que já temos (sem lib nova)

1. Rota `app/(app)/activity/[id].tsx` e `onPress` em `ActivityRow` (atividades `pending`
   da fila local também abrem, com o que tiver).
2. Hook `hooks/useActivityDetail.ts`: `select` em `activities` + título do plano; se
   `source = 'paceless'`, busca `activity_samples`.
3. Seções, cada uma escondida se faltar dado:
   - Cabeçalho: título, data/hora, origem/dispositivo.
   - Grade de métricas (R5): distância, ritmo médio, tempo em movimento, tempo
     decorrido, FC média, FC máx, esforço percebido.
   - Parciais (R14) com `SplitsTable` + barra horizontal; coluna FC se houver série.
   - Ritmo (R15): gráfico de área desenhado com `react-native-svg` (já instalado) a partir
     de `route`; ritmo médio, parcial mais rápida.
   - Frequência cardíaca (R18) + zonas (R19) a partir de `activity_samples`.
4. Componentes em `components/activityDetail/`, ≤200 linhas, tokens do tema, ícones
   lucide; funções puras de derivação em `lib/activityDetail/` com testes Jest
   (ritmo por janela, parcial mais rápida, zonas, FC por split).

Verificação: `npx tsc --noEmit`, `npx eslint .`, `npx jest`; checagem visual no build web
com uma corrida Paceless com GPS + cinta e com uma importada do Garmin (deve mostrar só
cabeçalho + grade).

### Fase 2 — derivados extras

- Mapa da rota (R2) — depende de aprovação de lib.
- Destaque de recorde / melhores marcas (R4, R12) cruzando com conquistas.
- Análise do treino (R13).

### Fase 3 — dados novos (precisa de decisão)

- Importar amostras dos provedores (Garmin Activity Details: GPS, FC, altitude,
  cadência, potência; Polar/Coros equivalentes; HealthKit/Health Connect: rota e FC).
  Exige migração (ex.: estender `activity_samples` com altitude/cadência/potência ou
  nova tabela) e mudança nas Edge Functions de webhook.
- Altitude no GPS do app → elevação (R22) e ritmo ajustado (R16).
- Calorias (R5), cadência (R21), potência (R20).

Fora de escopo: social, IA, clima, tênis, previsão de prova, condicionamento, upsell.

## Bibliotecas (aguardam aprovação)

- **Gráficos**: proposta é **não** instalar nada — desenhar área/barras com
  `react-native-svg` 15.16.0, que já está no projeto.
- **Mapa (R2)**: não há lib de mapa no projeto. Opções: `react-native-maps` (nativo,
  exige novo dev build) ou imagem estática gerada via Edge Function (chave fica no
  servidor). Decisão necessária antes da Fase 2.

## Perguntas em aberto

1. O que o Pedro diz nos áudios (não transcritos)?
2. Prioridade: mapa vs. importar amostras do Garmin (o caso real dele não tem rota)?
3. Detalhe vale para musculação também (só cabeçalho + duração + esforço)?
