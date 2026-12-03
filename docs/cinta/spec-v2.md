# Cinta cardíaca BLE v2: especificação

Status: proposta, aguardando aprovação. Nada aqui foi implementado.
Base: `main` (f016652). Contexto: feedback do testador (iPhone, TestFlight, Garmin HRM 600).

## 1. Problema

1. Na tela "Parear cinta cardíaca", o card da cinta alterna entre "Conectando..." e bpm
   (74, 72, 73, Conectando, 70...) mesmo com dados chegando.
2. Depois de "Usar esta cinta" e voltar, o card "Cinta cardíaca" em Dispositivos continua
   mostrando "Parear cinta".
3. O testador quer: estado conectado claro e estável, sem botão de reconectar quando conectado,
   cinta lembrada e reconectada sozinha nos próximos treinos (como Strava/Garmin).

## 2. Causas prováveis (pela leitura do código, não confirmadas)

- `hrSession.ts:108` usa `connectToDevice(id, { autoConnect: false, timeout: 10000 })`. O
  `timeout` do ble-plx tem corrida conhecida que derruba a conexão em intervalos fixos
  ([issue #1197](https://github.com/dotintent/react-native-ble-plx/issues/1197)).
- Cada `reconnecting` vira `onBpm(null)` em `heartRateBle.ts:49`, e bpm nulo vira
  "Conectando..." em `StrapDeviceList.tsx`. Não há histerese.
- Scan continua rodando enquanto a pré-visualização conecta (`useStrapPairing.ts:65-86`).
- `readingTimedOut` nunca volta a `false` (`useStrapPairing.ts:113-116`).
- `useHeartRateStrap` só carrega no mount; Dispositivos não remonta no `router.back()` e o
  `useFocusEffect` de `devices.tsx` só atualiza o hub. Cada tela tem sua própria instância.

## 3. Arquitetura proposta

### 3.1 Sessão BLE única no app

Novo store `lib/strap/strapStore.ts` (sem lib nova: estado em módulo + `useSyncExternalStore`).

- Dono único da sessão `startHeartRateSession`. Telas não abrem sessões próprias.
- Expõe: `strap` (salva ou nula), `state`, `bpm`, `lastReadingAt`, `battery` (opcional).
- Ações: `load()`, `save(device)`, `forget()`, `connect()`, `disconnect()`,
  `preview(deviceId)`, `stopPreview()`.
- `hooks/useStrap.ts` lê o store. `StrapCard`, pareamento e treino usam o mesmo hook.
  Isso resolve o problema 2 sem depender de foco.

### 3.2 Máquina de estados

| Estado | Significado |
|---|---|
| `idle` | sem cinta salva, ou sessão parada |
| `bluetoothOff` / `unauthorized` | sistema bloqueia |
| `searching` | procurando a cinta salva (retrieve por id, depois scan por nome) |
| `connecting` | link sendo aberto ou notificação 0x2A37 sendo assinada |
| `connected` | link ok e leitura nos últimos 5 s |
| `stale` | link ok, sem leitura há 5 a 15 s (ou contato com a pele perdido) |
| `reconnecting` | link caiu, tentativas em andamento |
| `lost` | desistiu após teto de tentativas (só em pareamento/fora de treino) |

Transições principais:

- `connecting -> connected` na primeira leitura válida (não no fim do connect).
- `connected -> stale` sem leitura por 5 s (mesma regra `STALE_READING_MS` do treino).
- `stale -> connected` na próxima leitura.
- Queda de link: `connected|stale -> reconnecting`. A UI continua mostrando
  "Conectada" com o último bpm por 10 s de folga (histerese); só depois mostra "Reconectando".
- `reconnecting -> lost` após 60 s fora de treino. Em treino, nunca desiste: backoff
  1, 2, 4, 8, 15 s (teto 15 s) até o treino acabar.

### 3.3 Conexão e reconexão

- Remover o `timeout` de `connectToDevice`. Teto de tempo em JS (15 s) com
  `cancelDeviceConnection` ao estourar.
- Antes de scan, tentar `manager.devices([savedId])` e conectar direto (equivale a
  `retrievePeripherals` no iOS). Sem resultado: scan com filtro 0x180D e match por nome
  (`fallbackScan.ts` já existe; mantém `onDeviceIdChanged`).
- Android: `autoConnect: false` sempre. Teste com `hrsim.py` no A12 (2026-12-02): com
  `autoConnect: true` e teto de 15 s, toda tentativa estourava o teto e a cinta não voltava
  em 60 s; com `false`, voltou em 12 a 16 s após a queda.
- Reassinar 0x2A37 após cada reconexão.
- Parar o scan assim que o usuário toca numa cinta no pareamento.
- Tocar de novo na mesma cinta já selecionada não reinicia a sessão.

### 3.4 Persistência

- Mantém o que existe: `connected_devices` (`provider='ble_hr'`, `device_id`, `device_name`)
  e cache AsyncStorage `paceless:ble-hr-device`.
- O cache é a fonte para conexão rápida; o banco sincroniza entre aparelhos só o nome
  (o id do iOS é por app e por aparelho, então id de outro aparelho é ignorado e cai no
  fallback por nome).
- Coluna `status` no banco deixa de significar "conectada agora"; passa a ser só
  "pareada". Estado de link é só local. Não precisa migração (mesmo valor `connected`).

### 3.5 Quando conectar automaticamente

- Ao abrir o treino (tela de pré-treino/treino ativo): `connect()` se houver cinta salva.
- Ao abrir Dispositivos: `connect()` leve para mostrar status; desconecta ao sair da tela
  se não houver treino ativo (economia de bateria da cinta e do aparelho).
- Após "Usar esta cinta": a sessão da pré-visualização vira a sessão do store (sem
  derrubar e reconectar).

## 4. Estados de UI (texto PT-BR, ícones lucide, tokens do design system)

### 4.1 Dispositivos, card "Cinta cardíaca"

| Estado | Linha principal | Ação |
|---|---|---|
| sem cinta | "Nenhuma cinta pareada" | botão "Parear cinta" |
| `searching`/`connecting` | "{nome} · Conectando..." | nenhuma |
| `connected` | "{nome} · Conectada · 72 bpm" (ícone `HeartPulse`) | menu "Trocar" / "Esquecer" |
| `stale` | "{nome} · Conectada · sem leitura" | nenhuma; dica "Ajuste a cinta no peito" |
| `reconnecting` (após folga) | "{nome} · Reconectando..." | nenhuma |
| `lost`/`idle` com cinta | "{nome} · Pareada" | "Conectar" |
| `bluetoothOff` | "Bluetooth desligado" | "Abrir ajustes" |

Sem botão de reconectar enquanto `connected`/`stale`/`connecting`.

### 4.2 Pareamento

- Linha selecionada: "Conectando..." só antes da primeira leitura. Depois, bpm estável;
  quedas curtas mantêm o último bpm esmaecido; após 10 s, "Reconectando...".
- `readingTimedOut` reinicia a cada leitura; "Sem leitura..." só em `stale`.
- "Usar esta cinta" habilitado só com ao menos uma leitura recebida.

### 4.3 Durante o treino

- Chip de FC: `connected` mostra bpm; `stale` mostra último bpm esmaecido + "--" após 15 s;
  `reconnecting` mostra ícone discreto, sem modal nem toast repetido.
- Uma notificação curta quando a cinta volta ("Cinta reconectada"), no máximo 1 por minuto.

## 5. Casos de borda

- Cinta presa a outro aparelho (relógio Garmin): pode recusar ou alternar conexão. HRM 600
  aceita poucas conexões BLE simultâneas (fonte não oficial) e tem modo seguro/aberto.
  Mensagem: "Se a cinta estiver conectada a um relógio, desconecte ou ative o modo aberto".
- Contato com a pele perdido (flag 0x2A37): vai para `stale`, não descarta em silêncio.
- id do iOS muda (reinstalação/novo aparelho): fallback por nome e atualiza cache.
- Duas cintas com o mesmo nome: preferir id; se ambíguo, pedir escolha.
- Bluetooth desligado no meio do treino: `bluetoothOff`, retoma sozinho ao ligar.
- App em segundo plano/tela bloqueada: hoje o link cai no iOS (ver seção 6).
- Usuário sem cinta: nada de scan automático.
- Logout: `disconnect()` e limpa cache local.

## 6. O que exige build nativo (não vai por OTA)

- `isBackgroundEnabled: true` (UIBackgroundModes `bluetooth-central`) para manter o link
  com a tela bloqueada e reconectar em segundo plano. Muda o fingerprint de runtime.
- Restauração de estado do CoreBluetooth (`restoreStateIdentifier`), se adotada.
Todo o resto (store, máquina de estados, remover timeout, UI) é JS e vai por OTA.

Bibliotecas novas: nenhuma.

## 7. Testes sem cinta física

Pode testar:
- Simulador BLE no Linux (`hrsim.py`, BlueZ via D-Bus, nome "HRM SIM", serviço 0x180D,
  bateria 0x180F). Comandos: queda (`d`), desconectar mantendo anúncio (`k`), parar
  notificações mantendo link (`s`), mudar bpm. Valida: estados, histerese, reconexão,
  cinta lembrada, `stale`, Dispositivos atualizando, sem botão reconectar.
- Galaxy A12 com Metro na porta 8083 (`adb reverse tcp:8083 tcp:8083`).
- Testes unitários da máquina de estados com eventos sintéticos (reducer puro).
- Parser 0x2A37 com payloads gravados.

Não pode testar:
- Comportamento do iOS (CoreBluetooth, id por app, segundo plano) sem iPhone na bancada.
- Peculiaridades da Garmin HRM 600 (modo seguro, várias conexões, suspensão fora do peito).
- Rádio real com interferência e distância.
Por isso a v2 sai com a telemetria (spec em `feat/telemetry`, `docs/telemetria/spec.md`)
ligada para o testador, para validar no iPhone dele.

## 8. Ganchos de telemetria BLE

O store recebe um `onTrace` opcional; sem telemetria ativa, é no-op.

| Evento | Atributos |
|---|---|
| `ble.state` | `from`, `to`, `reason` |
| `ble.scan.start` / `ble.scan.end` | `filter`, `found`, `duration_ms` |
| `ble.scan.result` | `name`, `id_hash`, `rssi` |
| `ble.connect.start` / `.ok` / `.fail` | `id_hash`, `attempt`, `via` (retrieve/scan), `error_code`, `duration_ms` |
| `ble.disconnect` | `error_code`, `connected_for_ms` |
| `ble.reconnect.scheduled` | `attempt`, `delay_ms` |
| `ble.monitor.error` | `error_code`, `message` |
| `ble.reading` | agregado a cada 10 s: `count`, `min`, `max`, `last`, `gaps_ms`, `contact`, `rr_count`; modo `full`: payload cru base64 nas 30 primeiras e 1 a cada 10 |
| `strap.saved` / `strap.forgotten` | `name`, `id_hash` |
| `ui.state` | `screen`, `card_state` (o que o usuário viu) |

id do aparelho sempre com hash (no Android é o MAC). FC é dado de saúde: crua só em `full`.

## 9. Plano de implementação (uma fase por vez, cada uma com aprovação)

1. Reducer puro da máquina de estados + testes.
2. Remover `timeout`, retrieve antes de scan, parar scan no select, `autoConnect` Android.
3. Store único + `useStrap`; migrar pareamento, `StrapCard` e treino.
4. Estados de UI das três telas.
5. Ganchos de telemetria.
6. Teste com `hrsim.py` no A12; `npx tsc --noEmit` e `npx eslint .`.
7. (Build nativo, separado) `isBackgroundEnabled: true`.

## 10. Perguntas abertas

- O relógio Garmin do testador estava conectado à cinta ao mesmo tempo? Modo seguro?
- O texto visto era "Conectando..." ou "Sem leitura..."?
- O ble-plx 3.5.1 já inclui o PR #1226?

## 11. Teste no A12 com hrsim (2026-12-02)

Supabase local, usuário de teste local, Metro 8083. Verificado:

- Descoberta do "HRM SIM"; linha selecionada estável (bpm a cada 1 s, sem voltar a "Conectando...").
- Queda de 10 s no pareamento: último bpm esmaecido por 10 s, depois "Reconectando...";
  dica de relógio aparece após 15 s sem leitura; volta sozinha após o fix de `autoConnect`.
- "Usar esta cinta": `connected_devices` gravado; Dispositivos mostra
  "HRM SIM · Conectada · N bpm", sem botão "Conectar"; sessão liberada ao sair da tela.
- Treino livre: conecta sozinha; queda de 10 s reconecta em ~13 s e mostra "Cinta reconectada".
- Notificações paradas com link ativo: "-- bpm" + "Ajuste a cinta no peito." no treino.
- "Remover cinta": card volta a "Nenhuma cinta pareada", link encerrado, linha removida do banco.

Corrigido no teste: `autoConnect` no Android; após desistir (60 s) a linha do pareamento
mostrava "Conectada" sem bpm, agora mostra "Sem conexão. Toque para tentar de novo." e o
toque reabre a sessão.
