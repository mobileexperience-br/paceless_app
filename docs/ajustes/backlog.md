# Backlog de ajustes de UX

Lista viva dos pontos encontrados navegando no app (web ou celular). Cada item vira uma tarefa com branch própria.

Status: `aberto` · `em andamento` · `feito (aguardando OTA)` · `publicado`

| # | Tela | Problema | Origem | Branch | Status |
|---|------|----------|--------|--------|--------|
| 1 | Atividades | Abas quebram no meio da palavra ("Caminhad a", "Fortaleci mento") | Print do usuário 2026-12-15 | fix/activity-tabs | publicado (OTA 2026-12-15) |
| 2 | Detalhe da atividade | Pouco detalhado comparado a outros apps (vídeo do Pedro 2026-12-14) | Pedro | feat/activity-detail | publicado (OTA 2026-12-15) |
| 3 | Build info | Rótulo "Mensagem do update" mostra o ID do grupo; renomear para "Grupo do update" | Revisão interna | — | aberto |
| 4 | Treino | Diálogo "Retomar treino?" do botão iniciar não fecha com o voltar do Android | QA A12 | — | aberto |
| 5 | Página conta-confirmada (paceless.pages.dev) | No computador tenta abrir `paceless://` e o navegador mostra o diálogo xdg-open; no desktop deve só confirmar e orientar a entrar | Teste web do usuário 2026-12-15 | — | aberto |

## Como adicionar

Manda o print ou descreve o ponto no chat. Eu registro aqui com a tela, o problema e a origem.

## Pendências do detalhe da atividade

- `heartRateBySplit` erra a FC por parcial quando a corrida tem pausas (precisa início/fim de cada parcial no tipo `Split`).
- Atividades importadas (Garmin, Health) só trazem resumo: sem rota, parciais nem amostras. Fase 3 exige importar amostras.
- Mapa da rota: decidir entre `react-native-maps` (build nativo) ou imagem estática via Edge Function.
- Áudios do Pedro de 2026-12-14 não transcritos (sem modelo whisper).
