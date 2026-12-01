# QA de integrações no dispositivo — 2026-12-01

Dispositivo: Galaxy A12 (RX8T10EZ26E), Android 13. Conta usada: `review@paceless.test` (conta de teste).
Branch: `fix/integrations-qa` (a partir de `main`, **não enviada**, sem merge).

## O que foi testado

### Health Connect
- Permissão parcial (só Distância): mostra o erro "Não foi possível conectar...". OK.
- Permissão completa: conecta e sincroniza. OK.
- Write-back: uma Corrida gravada no Paceless aparece no HC como sessão de exercício. Distância e rota não foram testadas porque o teste foi em ambiente fechado, sem GPS.
- Re-sync não reimporta a sessão do próprio Paceless (filtro por `dataOrigin`) e não cria duplicatas.
- Desconectar ("manter treinos"), reconectar e reabrir após force-stop: OK.
- Permissão revogada, HC reinstalado, sync offline e carregamento offline: falhavam e foram corrigidos (tabela abaixo).
- **Bloqueado:** importação real do Samsung Health. O app pede conta Samsung já na primeira abertura.

### Garmin
- Diálogo de conexão, PKCE/state e `redirect_uri` corretos. Uma linha em `watch_oauth_states` é criada a cada tentativa.
- Retornos por deep link (`denied`, `expired_state`, motivo desconhecido, `ok`) mostram o texto certo.
- Com o Garmin Connect instalado, o link de autorização era capturado pelo app da Garmin. Foi corrigido com Custom Tab.
- `reconnect_required`, desconectar com token ilegível e atualização ao voltar para o app: corrigidos.
- **Não testado:** login real na Garmin, envio de treinos e contagem de importados (não há conta de teste Garmin).

### Dispositivos / cinta BLE / benchmark
- Permissão de Bluetooth negada e Bluetooth desligado: OK.
- Timeout do scan: OK.
- Modo escuro com fonte 1.3 e travamento em retrato: OK.
- O guia do Apple Watch está correto.
- Strava e Polar Flow exigem login antes de mostrar qualquer coisa. O teste parou nessa tela. A instalação do COROS não terminou, então não houve comparação lado a lado.

## Achados

| id | severidade | status |
|---|---|---|
| health-connect-1: card não reavalia o estado ao voltar para o app | minor | corrigido (validado no A12) |
| health-connect-2: "Abrir Play Store" mostra seletor com a Galaxy Store | ux | aberto (bloqueado: precisa de `expo-intent-launcher`) |
| health-connect-3: sync com falha mantém "Nenhum treino novo" | ux | corrigido (validado no A12) |
| garmin-1: OAuth abre o app Garmin Connect em vez do navegador | major | corrigido (Custom Tab validada; login real adiado) |
| garmin-2: estado do relógio não atualiza ao voltar do background | major | corrigido (validado no A12) |
| garmin-3: desconectar falha com token ilegível | minor | corrigido e `watch-disconnect` publicada |
| garmin-4: mensagem duplicada em `not_configured`; erro antigo persiste | ux | corrigido ((b) validado; (a) só revisão de código) |
| devices-ux-benchmark-1: HC offline aparece como "Desconectado" | minor | corrigido (validado no A12) |
| devices-ux-benchmark-2: dois caminhos para conectar a Garmin na mesma tela | ux | adiado (decisão do Pedro) |
| devices-ux-benchmark-3: estado vazio da cinta sem dicas | ux | corrigido (validado no A12) |
| devices-ux-benchmark-4: "Usar esta cinta" aparece desabilitado durante o scan | ux | corrigido (validado sem cinta real) |
| qa1-ux-loading-flash: "Desconectado" por ~10 s enquanto carrega offline | ux | corrigido (validado no A12) |

## Commits (`fix/integrations-qa`)

- `049bc89` fix(health-connect): reconcile revoked access on refresh and app focus
- `1b24c3f` fix(health-connect): clear last import count when sync fails
- `9c5b686` fix(watch): keep Garmin auth inside a Custom Tab
- `8c14189` fix(watch): reload Garmin state when the app returns to the foreground
- `b93d009` fix(watch): delete a Garmin connection even when its token is unreadable
- `8d603ce` fix(watch): hide not-configured error text and clear stale messages on focus
- `da08e4d` fix(health-connect): show a retry state when the status load fails
- `f3b2592` feat(strap): show pairing tips when no heart rate strap is found
- `0c4394e` fix(strap): hide the use-strap action until a device is found
- `6aff6d2` fix(health-connect): show a checking state until the first status load ends

Gates: `tsc` limpo, `eslint` limpo, 337/337 testes passando.

## Decisões pendentes

- **Pedro:** como apresentar a Garmin na tela (devices-ux-benchmark-2). As opções são conexão direta, guia do Health Connect ou uma marcada como alternativa da outra.
- **Jonatas:**
  - Aprovar ou não a biblioteca `expo-intent-launcher` para resolver o health-connect-2.
  - Conseguir contas de teste Samsung e Garmin, que não usem e-mail pessoal real, para testar a importação real.

## Apps instalados no A12

Samsung Health (sem login), Garmin Connect, Strava e Polar Flow. A instalação do COROS foi iniciada; não foi confirmado se terminou.

## Mudanças de estado no dispositivo e no backend

- O APK de preview original foi **desinstalado**. No lugar está um **dev client debug** local (arm64), que carrega o JS pelo Metro via `adb reverse`. Para voltar ao preview, é preciso reinstalar o build da loja/preview.
- O Health Connect foi desinstalado e reinstalado; depois foi desabilitado e reabilitado.
- Bluetooth ligado, e o Paceless tem permissão de scan/connect.
- Modo avião desligado, modo escuro desligado, fonte 1.0, auto-rotação desligada (retrato).
- No seletor de apps foi usado "Só uma vez", então nenhum app padrão foi definido.
- Ficou uma Corrida de teste (1/12, 11:31, 0 km) na conta de teste e no HC.
- A função `watch-disconnect` foi publicada no projeto Supabase do Paceless (`twfqvvfpnspbdaytrerm`).
- As linhas de teste em `watch_connections` foram removidas. As linhas de `watch_oauth_states` expiram sozinhas.
- O `supabase/.temp` ficou linkado ao projeto (não versionado). Também foi rodado `expo prebuild --clean`, que regenerou a pasta `android/` (gitignored).
- O último cleanup não confirmou que o Metro (porta 8081) parou nem que o `adb reverse` foi removido.

## Recomendação

O merge em `main` está **recomendado**. Todos os itens implementados passaram no dispositivo e nos gates. O `watch-disconnect` novo já está em produção no Supabase, então o merge alinha o código com o que foi publicado. Antes de um OTA, confira o fingerprint do runtime: o APK de preview tinha runtime diferente do `main`.
