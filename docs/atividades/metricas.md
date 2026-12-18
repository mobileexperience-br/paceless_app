# Métricas derivadas da atividade

Funções puras em `lib/activityDetail/` que calculam métricas a partir das amostras
(`activity_samples`) e dos campos do resumo. Todas devolvem `null` quando faltam dados.

## Dados armazenados (Garmin)

- `activity_samples.power_w` ← `powerInWatts`; `activity_samples.temperature_c` ← `airTemperatureCelcius`.
- `activities`: `calories_kcal` (`activeKilocalories`), `steps`, `avg_cadence_spm` /
  `max_cadence_spm` (`averageRunCadenceInStepsPerMinute` / `maxRunCadenceInStepsPerMinute`),
  `max_speed_mps` (`maxSpeedInMetersPerSecond`), `elevation_gain_m` / `elevation_loss_m`
  (`totalElevationGainInMeters` / `totalElevationLossInMeters`).
- `activities.laps`: `[{ index, start_offset_s }]` a partir de `activityDetails.laps[].startTimeInSeconds`.
  Distância, duração e FC por volta são derivadas das amostras no app (`laps.ts`).
- As métricas do resumo são reescritas quando chega o Activity Details (o upsert do resumo ignora duplicatas).

## Distância acumulada (`track.ts`)

Usa `distance_m` quando existe; senão integra `speed_mps × Δt` (ignorando lacunas > 30 s).

## Tempo em movimento e paradas (`movement.ts`)

Trecho parado: velocidade < 0,5 m/s ou lacuna de gravação > 30 s. Uma parada é uma sequência
contínua de trechos parados com mais de 5 s. Tempo em movimento = tempo total − soma das paradas
(quedas curtas ≤ 5 s contam como movimento).

## Melhores esforços (`efforts.ts`)

Janela deslizante sobre a distância acumulada, com interpolação linear do instante de início.
Distâncias: 400 m, 1 km, 5 km, 10 km (só as que a corrida cobre). `fastestSplit` escolhe o parcial
completo (≥ 999 m) de menor ritmo.

## GAP — ritmo ajustado pela inclinação (`kmSegments.ts`)

Custo energético de Minetti et al. (2002), em J/kg/m, com inclinação `i` limitada a ±0,45:

```
C(i) = 155.4 i^5 − 30.4 i^4 − 43.3 i^3 + 46.3 i^2 + 19.5 i + 3.6
```

Dentro de cada km, a inclinação é medida em blocos de ≥ 25 m (reduz ruído do altímetro).
Distância equivalente no plano = `Σ d × C(i) / 3.6`. GAP (s/km) = tempo em movimento do km /
(distância equivalente / 1000). Sem elevação, GAP fica `null`. O mesmo agrupamento por km
fornece FC média e cadência média por parcial.

## Deriva cardíaca (`physiology.ts`)

Amostras em movimento com FC e velocidade, divididas ao meio pela contagem. Razão de eficiência
= velocidade média / FC média em cada metade. Deriva (%) = (razão1 − razão2) / razão1 × 100.
Exige ≥ 60 amostras e ≥ 10 min em movimento. Positivo = FC subiu para o mesmo ritmo.

## Potência e temperatura (`physiology.ts`)

Média e máxima das amostras com potência. Potência normalizada: média móvel de 30 s,
elevada à 4ª potência, média, raiz 4ª (só com ≥ 30 s de dados). Temperatura: média simples.
