# Pesquisa: arquivo .FIT da Garmin para o detalhe da atividade

Data: 2026-12-18. Complementa [garmin.md](../integracoes-relogios/garmin.md) (que já descreve o webhook `activityFiles`, a validação do `callbackURL` e um esboço do parse).

Legenda: **[OFICIAL]** = doc da Garmin; **[COMUNIDADE]** = fórum/projeto open source; **a confirmar** = não verificado com conta real ou arquivo real de um fenix 8.

## 1. A Garmin entrega o .FIT original ao parceiro?

Sim, pela **Activity API** (não pela Health API).

- A Activity API oferece "activity data files (.FIT, GPX, .TCX)" com o detalhe completo da atividade **[OFICIAL]** ([Activity API](https://developer.garmin.com/gc-developer-program/activity-api/) — a página retornou 404 em 2026-12-18; conteúdo visto no índice de busca; ver também [overview](https://developer.garmin.com/gc-developer-program/overview/)).
- Os níveis Starter e Enterprise incluem Activity API com JSON + FIT. Starter é só push e sem histórico; Enterprise tem push ou ping/pull e backfill de pelo menos 1 mês **[OFICIAL]** ([overview](https://developer.garmin.com/gc-developer-program/overview/)).
- Notificação `activityFiles` com `{userId, summaryId, activityId, fileType: "FIT"|"TCX"|"GPX", callbackURL}`. O `callbackURL` (`apis.garmin.com/wellness-api/rest/activityFile?...`) tem token curto e é de uso único: baixar e guardar no Storage na hora **[COMUNIDADE]** (detalhado em [garmin.md](../integracoes-relogios/garmin.md); guia de integração em cópia não oficial no [Scribd](https://www.scribd.com/document/794184899/Garmin-Developer-Program-Activity-API)).
- Um moderador do fórum recomenda a Activity API para plataformas de treino que precisam do FIT **[COMUNIDADE]** ([fórum](https://forums.garmin.com/developer/fit-sdk/f/discussion/439649/recommended-integration-architecture-for-a-web-based-cycling-coaching-platform)).
- Permissão: o usuário precisa conceder o escopo de atividades no OAuth (permissão "ACTIVITY_EXPORT" no endpoint de permissões do usuário) — **a confirmar** o nome exato no PDF da Activity API.
- Restrição relatada: desde out/2026 o .FIT entregue pela API viria **sem** VO2max, tempo de recuperação e performance condition — fonte única, **a confirmar** (ver garmin.md, linha sobre Runalyze/Sahha).

## 2. O que um fenix 8 grava no .FIT (corrida)

Nomes do perfil público do FIT SDK **[OFICIAL]** ([Profile.xlsx / FIT SDK](https://developer.garmin.com/fit/download), [Decoding activity files](https://developer.garmin.com/fit/cookbook/decoding-activity-files/)). Presença no fenix 8 depende de sensor: running dynamics vêm do relógio (pulso, modelos recentes) ou de HRM-Pro / RD Pod — **a confirmar** com um arquivo real.

| Métrica | Mensagem `record` (por segundo) | `session` / `lap` (resumo) |
|---|---|---|
| Tempo de contato com o solo (GCT) | `stance_time` (ms), `stance_time_percent` | `avg_stance_time`, `avg_stance_time_percent` |
| Equilíbrio do GCT | `stance_time_balance` (%) | `avg_stance_time_balance` |
| Oscilação vertical | `vertical_oscillation` (mm) | `avg_vertical_oscillation` |
| Razão vertical | `vertical_ratio` (%) | `avg_vertical_ratio` |
| Comprimento da passada | `step_length` (mm) | `avg_step_length` |
| Cadência | `cadence` (+ `fractional_cadence`) | `avg_running_cadence`, `max_running_cadence` |
| Potência de corrida | `power` | `avg_power`, `normalized_power` |
| Training Effect aeróbico | — | `total_training_effect` |
| Training Effect anaeróbico | — | `total_anaerobic_training_effect` |
| Training load da atividade | — | `training_load_peak` (**a confirmar** semântica) |
| Rótulo do benefício principal | — | sem campo público; possivelmente em mensagem não documentada (**a confirmar**) |
| VO2max | sem campo público | estimativa só em mensagem não documentada (comunidade cita msg 140, campo 7 em METs × 3,5) — **a confirmar**, e pode ter sido removido do FIT da API |

Running dynamics no fenix 8 por pulso: a Garmin passou a estimar alguns no pulso em modelos recentes — **a confirmar** quais (GCT balance normalmente exige HRM-Pro/RD Pod).

Recomendação de produto: VO2max e status de treino vêm melhor da Health API (`userMetrics`), não do FIT.

## 3. Parse do .FIT numa Edge Function (Deno)

| Opção | Licença | Tamanho | Observações |
|---|---|---|---|
| `npm:@garmin/fitsdk` (oficial) | FIT Protocol License (não é OSI); royalty-free; uso comercial server-side sem resposta oficial no fórum | ~0,9 MB desempacotado | ESM puro, sem dependências; perfil sempre atualizado; Deno via `npm:` **a confirmar** com `supabase functions serve` |
| `fit-file-parser` | MIT | ~290 kB | Popular; perfil pode atrasar campos novos |
| `fit-decoder` | MIT | pequeno | Menos mantido |

Fontes: [npm @garmin/fitsdk](https://npmjs.com/package/%40garmin%2Ffitsdk), [GitHub fit-javascript-sdk](https://github.com/garmin/fit-javascript-sdk), [licença/download](https://developer.garmin.com/fit/download), [dúvida sobre uso comercial](https://forums.garmin.com/developer/fit-sdk/f/discussion/446511/commercial-server-side-use-of-garmin-fitsdk-in-a-saas-application), [fit-file-parser](https://app.unpkg.com/fit-file-parser@3.0.2/files/README.md), [fit-decoder](https://github.com/tomazs/fit-decoder).

Cuidados: arquivo de corrida longa tem alguns MB; parsear em invocação separada do download (limites de CPU/memória da Edge Function), gravar só agregados + série reduzida (ex.: 1 ponto a cada 5–10 s) no banco, e manter o .FIT bruto no Storage para reprocessar.

## 4. Recomendação

1. Usar `npm:@garmin/fitsdk` (oficial, sem deps, perfil completo). Usar a FIT Protocol License como já aceita no cadastro do programa; registrar a dúvida de uso comercial e ter `fit-file-parser` (MIT) como plano B.
2. Fluxo: `activityFiles` → baixa o .FIT pro Storage → job de parse → tabela de métricas por atividade (resumo do `session`/`lap`) + série reduzida de `record` para gráficos.
3. Training Effect e running dynamics: do FIT. VO2max e carga/estado de treino: da Health API.
4. Na UI, mostrar cada bloco só se o campo existir (relógio sem sensor = bloco omitido, não zero).

## 5. Estimativa de esforço

| Item | Esforço |
|---|---|
| Spike: rodar `@garmin/fitsdk` no Deno com um .FIT real do fenix 8 e listar os campos presentes | 0,5 dia |
| Job de parse + migração (tabela de métricas e série) | 1,5–2 dias |
| Ligar ao webhook `activityFiles` existente + reprocessamento | 0,5–1 dia |
| Testes com arquivos reais (com/sem HRM-Pro) | 1 dia |
| **Total backend** | **~3,5–4,5 dias** (UI à parte) |

Bloqueio: acesso aprovado à Activity API e uma conta com fenix 8 para obter um .FIT real.
