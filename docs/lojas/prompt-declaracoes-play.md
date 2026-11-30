# Prompt: declarações de Localização e Foreground service (Google Play Console)

Prompt pronto para colar num LLM de navegador (Claude in Chrome ou similar) que vai preencher, no Play
Console, **App content > Sensitive app permissions** (Location permissions) e **App content > Foreground
service permissions**. As respostas abaixo foram tiradas do código real do app (ver "Base técnica").

## Base técnica (conferida no repositório)

- `app.json` > plugin `expo-location`: `locationWhenInUsePermission` definido,
  `locationAlwaysAndWhenInUsePermission: false`, `locationAlwaysPermission: false`,
  `isAndroidBackgroundLocationEnabled: false`, `isAndroidForegroundServiceEnabled: true`.
- `app.json` > `android.blockedPermissions` inclui `android.permission.ACCESS_BACKGROUND_LOCATION`
  (o manifesto gerado tem `tools:node="remove"` para ela).
- Manifesto gerado: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `FOREGROUND_SERVICE`,
  `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`. Bluetooth com `neverForLocation` (não usa localização).
- `lib/trackingSession.ts`: só chama `requestForegroundPermissionsAsync` (nunca pede localização em segundo
  plano). Ao tocar em "Iniciar treino", chama `startLocationUpdatesAsync` com `foregroundService`
  (notificação "Paceless — treino em andamento" / "Registrando distância e ritmo do seu treino.",
  `killServiceOnDestroy: true`). O serviço para em "Finalizar" ou "Descartar" (`stopLocationUpdatesAsync`).
  Se o serviço falhar, cai para `watchPositionAsync` só com o app aberto.
- Tela: `app/(app)/workout/[id].tsx` (botões "Iniciar treino", "Finalizar treino", "Descartar").
- Health Connect, HealthKit e Bluetooth **não** fazem parte destas duas declarações.

## Respostas esperadas (resumo)

| Pergunta | Resposta |
|---|---|
| App acessa localização em segundo plano (`ACCESS_BACKGROUND_LOCATION`)? | **Não**. Não há declaração de background location a preencher; se o formulário aparecer, ele não deveria, conferir o App bundle explorer |
| Permissões de localização usadas | `ACCESS_FINE_LOCATION` e `ACCESS_COARSE_LOCATION`, só em uso (while in use) |
| Foreground service type | **Location** (`FOREGROUND_SERVICE_LOCATION`) |
| Outros tipos de foreground service | Nenhum |
| Tarefa iniciada pelo usuário? | **Sim**, ao tocar em "Iniciar treino" |
| Pode ser adiado/interrompido pelo sistema? | Não sem prejudicar o usuário: a medição de distância/ritmo/rota precisa ser contínua |
| Vídeo | Obrigatório, link do YouTube não listado |

## Prompt para colar no LLM do navegador

```
Você vai preencher declarações no Google Play Console do app "Paceless" (pacote com.paceless.app).
Regras:
- Não envie o app para revisão, não publique release e não altere nada fora das duas seções abaixo.
- Não digite senhas. Se pedir login, pare e me avise.
- Não use nem altere a conta me@theosarkhe.com.
- Antes de clicar em "Save"/"Submit" em cada seção, me mostre um resumo do que vai salvar e espere meu OK.
- Textos de justificativa vão em INGLÊS, exatamente como abaixo.
- Se o formulário pedir algo que não está aqui, pare e me pergunte. Não invente.

PASSO 0 - Conferir o manifesto
Vá em "Test and release > App bundle explorer" (ou "Latest releases and bundles"), abra o bundle mais
recente > "Permissions". Confirme e me relate:
- presentes: ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION, FOREGROUND_SERVICE,
  FOREGROUND_SERVICE_LOCATION, POST_NOTIFICATIONS
- AUSENTE: ACCESS_BACKGROUND_LOCATION
Se ACCESS_BACKGROUND_LOCATION aparecer, PARE e me avise (o app não deveria pedir).

PASSO 1 - Location permissions
Vá em "Policy and programs > App content". Se existir a declaração "Location permissions" /
"Sensitive app permissions":
- Does your app access location in the background? -> No
- Se houver lista de recursos que usam localização, descreva:
  "Location is used only while the user is actively recording a run or walk that they started
  themselves, to measure distance, pace and the route. The app requests only foreground
  ('while in use') location permission. It never requests ACCESS_BACKGROUND_LOCATION."
Se essa declaração não aparecer em App content (esperado, porque não há background location), apenas me
informe e siga para o passo 2.

PASSO 2 - Foreground service permissions
Em "App content", abra "Foreground service permissions" (Manage/Start declaration).
- Marque o tipo: Location (FOREGROUND_SERVICE_LOCATION). Nenhum outro tipo.
- Caso de uso / task: escolha a opção de rastreamento de exercício/atividade física iniciado pelo
  usuário (ex.: "User-initiated location sharing / fitness tracking"; se só houver "Other", use Other).
- Descrição do uso (English):
  "Paceless is a running and walking coach. When the user taps 'Iniciar treino' (Start workout) on the
  workout screen, the app starts a foreground service of type location to record GPS points so it can
  measure distance, pace and the route of that workout. A persistent notification ('Paceless - treino
  em andamento') is shown the whole time. The service keeps working when the screen is locked or the
  user switches apps, because a run usually happens with the phone in a pocket. It stops as soon as the
  user taps 'Finalizar treino' (Finish workout) or 'Descartar' (Discard), and it is also killed if the
  app is closed. The app never requests background location permission; location is only collected
  during a workout the user explicitly started."
- Impacto se adiado/interrompido pelo sistema (English):
  "If the system deferred or stopped this task, the workout would lose GPS points, so the distance,
  pace and route shown to the user would be wrong or incomplete. The task must run continuously and
  immediately for the whole duration of the workout the user started."
- Vídeo: cole o link do YouTube (não listado) que vou te passar: <COLE_AQUI_O_LINK_DO_VIDEO>
  Se eu ainda não tiver passado o link, salve como rascunho se possível e me avise; não envie sem ele.

Ao final, me relate o que ficou salvo em cada seção e qualquer aviso/erro exibido pelo Console.
```

## Vídeo obrigatório da Foreground service (o que precisa mostrar)

Requisitos: até ~30 s, aparelho Android real, app de produção/teste interno (não Expo Go), sem dados
pessoais reais na tela (usar a conta de revisão de `docs/lojas/conta-revisor.md`). Sequência:

1. (0-5 s) App aberto na tela do treino do dia (`workout/[id]`), botão "Iniciar treino" visível.
2. (5-8 s) Tocar em "Iniciar treino"; se aparecer, aceitar a permissão de localização "Durante o uso do
   app" (mostra que só pedimos foreground) e a de notificação.
3. (8-13 s) Mostrar o cronômetro/distância rodando.
4. (13-18 s) Puxar a barra de notificações e mostrar a notificação persistente
   "Paceless — treino em andamento".
5. (18-23 s) Ir para a tela inicial do Android (ou bloquear e desbloquear) e voltar: a notificação continua
   e o treino seguiu contando.
6. (23-30 s) Voltar ao app, tocar em "Finalizar treino", confirmar, e puxar a barra de notificações
   mostrando que a notificação sumiu (serviço parado).

Upload: YouTube > Criar > Enviar vídeo > visibilidade **Não listado** (Unlisted). Copiar o link
`https://youtu.be/...` e colar no campo de vídeo da declaração (substitui `<COLE_AQUI_O_LINK_DO_VIDEO>`).

## Como gravar no Galaxy A12 com `adb screenrecord` (não gravar agora)

O Galaxy A12 (serial `RX8T10EZ26E`) pode estar em uso por outro fluxo; só gravar quando estiver livre.
Guia geral do aparelho: `docs/teste-dispositivo-android.md`.

1. Conectar e conferir: `adb devices` (deve listar `RX8T10EZ26E  device`).
2. Garantir o build de produção/teste interno instalado (`adb -s RX8T10EZ26E shell pm list packages | grep com.paceless.app`)
   e logado na conta de revisão. Ativar GPS. Opcional: limpar notificações e ativar "Não perturbe" para não
   vazar notificações pessoais.
3. Para mostrar o pedido de permissão do zero (opcional):
   `adb -s RX8T10EZ26E shell pm revoke com.paceless.app android.permission.ACCESS_FINE_LOCATION`
   `adb -s RX8T10EZ26E shell pm revoke com.paceless.app android.permission.ACCESS_COARSE_LOCATION`
4. Abrir o app na tela do treino e iniciar a gravação (limite de 30 s):
   `adb -s RX8T10EZ26E shell screenrecord --time-limit 30 --bit-rate 6000000 /sdcard/fgs-location.mp4`
5. Executar a sequência acima no aparelho dentro dos 30 s (ensaiar antes uma vez).
6. Baixar e apagar do aparelho:
   `adb -s RX8T10EZ26E pull /sdcard/fgs-location.mp4 .`
   `adb -s RX8T10EZ26E shell rm /sdcard/fgs-location.mp4`
7. Conferir o vídeo (sem dados pessoais, notificação visível) e subir no YouTube como Não listado.

Observação: `screenrecord` não grava a tela de bloqueio segura em alguns aparelhos (fica preta); por isso o
passo 5 da sequência prefere "ir para a tela inicial" em vez de bloquear.
