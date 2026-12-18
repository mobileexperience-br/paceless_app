# Notificação de treino em andamento — spec

Status: proposta (pesquisa + design). Nada implementado ainda.

## Problema atual

A notificação vem do foreground service do `expo-location`
(`lib/trackingSession.ts`, `foregroundService`): título fixo "Paceless — treino em
andamento", corpo fixo, card inteiro colorizado em lime (`notificationColor` liga
`setColorized(true)`), sem tempo, sem métricas, sem ações. O toque abre o launcher
genérico (PendingIntent mutável).

Confirmado no código (`node_modules/expo-location/.../LocationTaskService.kt`):
- título/corpo/cor são lidos **uma vez** no `startForeground`; não há API para atualizar;
- canal `appId:taskName`, `IMPORTANCE_LOW`, `CATEGORY_SERVICE`;
- ícone: meta-data `expo.modules.location...foreground_service_icon` ou
  `drawable/notification_icon`;
- id da notificação = `sServiceId++` (privado), `foregroundServiceType="location"`.

`expo-notifications` (~58.1.7): permite apresentar/atualizar por `identifier`,
`sticky`, `color`, categorias com ações. **Não** expõe `setUsesChronometer`,
`setWhen`, `setOnlyAlertOnce`, `setColorized(false)` nem `setOngoing` sobre a
notificação do service. Logo, cronômetro nativo exige código nativo.

## Referência de mercado

- Strava, Nike Run Club, adidas Running, Garmin Connect, Runna (Android): padrão
  comum é notificação **standard** (não colorizada), título com tipo de atividade
  e tempo correndo, linha com distância/ritmo, ações Pausar/Retomar (algumas
  Finalizar só no app, para evitar toque acidental), visível na tela de bloqueio.
  (Observação de uso dos apps; documentação pública desses apps sobre a
  notificação não foi encontrada — ex.: suporte Strava só cobre auto-pause:
  https://support.strava.com/hc/en-us/articles/216919277-Auto-Pause-Android)
- Android: header time via `setWhen` + `setUsesChronometer(true)` faz o sistema
  tickar o tempo sem atualizar a notificação
  (https://developer.android.com/reference/android/app/Notification.Builder#setUsesChronometer(boolean)).
- Android 16: `ProgressStyle` e Live Updates promovidas (chip na status bar)
  (https://developer.android.com/develop/ui/views/notifications/progress-centric,
  https://developer.android.com/about/versions/16/features/progress-centric-notifications,
  https://medium.com/justeattakeaway-tech/live-updates-and-progress-notifications-for-android-16-at-jet-b0c87eab17b4).
  Avisos: `setWhen` deve ser coerente, senão update é ignorado; precisa de
  `POST_PROMOTED_NOTIFICATIONS`. Fora do MVP (o A12 roda One UI 5/Android 13).
- Wear OS Ongoing Activity (futuro relógio):
  https://developer.android.com/training/wearables/ongoing-activity
- iOS: Live Activity (ActivityKit) na tela de bloqueio e Dynamic Island; HIG cita
  apps de treino com métricas em tempo real e controles pausar/cancelar; limite
  de 8h; o app Fitness do iOS 26 faz isso
  (https://developer.apple.com/design/human-interface-guidelines/live-activities,
  https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities,
  https://9to5mac.com/2025/12/04/ios-26-made-live-activities-even-better-on-iphone-heres-whats-new/).

## Design recomendado (Android)

Estilo **standard** (nada de MediaStyle — semântica de mídia é errada e o One UI
o coloca no painel de mídia; nada de RemoteViews custom — quebra entre One UI /
Pixel / dark mode e o Android 12+ limita a área). Não colorizar o card:
`setColorized(false)`, `setColor(#BCD243)` só tinge ícone e ações. Visual
premium vem de tipografia do sistema + cronômetro + ícone limpo.

| Campo | Rodando | Pausado |
|---|---|---|
| Small icon | P negrito (opção A) | idem |
| Header (subText) | `Corrida livre` / nome do treino | `Pausado` |
| Header time | cronômetro do sistema (`setWhen(start - pausedMs)`, `setUsesChronometer`) | sem cronômetro; título mostra tempo congelado |
| Título | `2,41 km · 5'12"/km` | `Pausado · 12:34` |
| Texto | `Ritmo médio 5'20"/km` (+ ` · 148 bpm` com cinta) | `2,41 km · toque Retomar para continuar` |
| Ações | `Pausar` | `Retomar` · `Finalizar` |

Estados extras (substituem o texto, nunca o título):
- GPS fraco (precisão > 30 m por > 15 s): `Sinal de GPS fraco — distância pode variar`.
- Cinta conectada: acrescenta `· 148 bpm`; cinta caiu: `Cinta desconectada`.
- Sem permissão de notificação (Android 13+, `POST_NOTIFICATIONS` negada): o
  service continua, mas a notificação some da gaveta (só aparece no gerenciador
  de tarefas). Pedir a permissão no fluxo de iniciar treino.

Comportamento:
- `ongoing` (não descartável — já é, por ser FGS), `setOnlyAlertOnce(true)`,
  `VISIBILITY_PUBLIC` (métricas na tela de bloqueio; não há dado sensível),
  `CATEGORY_WORKOUT` não existe → manter `CATEGORY_SERVICE` /`CATEGORY_PROGRESS`.
- Toque: PendingIntent **imutável** com deep link `paceless://treino/ativo`.
- `Finalizar` na notificação só abre a tela de resumo (confirmação no app), não
  encerra direto — evita perder treino por toque acidental no bolso.
- Canal: novo `workout-live`, importância LOW (sem som/vibração), nome PT-BR
  "Treino em andamento".

Cadência / bateria:
- Tempo: 0 updates (o SO tica o cronômetro).
- Distância/ritmo: update a cada **15 s** ou a cada 100 m, o que vier antes, e só
  se o texto mudou. Tela de bloqueio desligada não custa nada a mais; cada
  `notify` é IPC barato (~ms). Evitar 1 s (rate-limit do NotificationManager
  descarta updates acima de ~5/s por app e gasta CPU à toa).
- O GPS em si continua sendo o custo dominante; a notificação é desprezível.

## O que é JS vs nativo

Só JS (possível hoje, sem build nova): trocar textos estáticos, desligar
colorização (passando `notificationColor` undefined), ícone via plugin.
Não dá: tempo correndo, métricas vivas, ações.

Precisa nativo — **módulo Expo local** `modules/workout-notification` (Kotlin,
sem lib npm nova):
- `update({ startedAt, pausedMs, paused, title, text, actions })`: procura em
  `NotificationManager.activeNotifications` a notificação do canal do
  `expo-location` (ou o id do FGS) e chama `notify(sameId, novaNotificação)` —
  substitui a notificação do service sem forkar o `expo-location`.
  Alternativa mais limpa: o módulo ter o próprio foreground service
  `type=location` e o expo-location rodar sem `foregroundService`; mais código,
  mais risco — só se o replace der problema.
- Ações via `BroadcastReceiver` → evento `onAction('pause'|'resume'|'finish')`
  pelo módulo; com app morto, o receiver grava o comando no SharedPreferences e
  o JS (task de location) lê na próxima execução.
- Ao parar, nada a fazer: `stopForeground(REMOVE)` do expo-location limpa.
- Requer nova dev build (regra do projeto: módulo nativo → rebuild).

## iOS — Live Activity (só plano)

Precisa de widget extension (SwiftUI) + ActivityKit, App Group e um config
plugin em `plugins/` que adiciona o target no prebuild. Conteúdo: tempo com
`Text(timerInterval:)` (tica sozinho, igual ao cronômetro Android), distância e
ritmo atualizados pelo app a cada 15 s enquanto em background com location,
botões Pausar/Retomar via App Intents (iOS 17+). Dynamic Island: compacto =
ícone + tempo; expandido = tempo, km, ritmo. Esforço estimado: 2–3 dias; iOS
não é alvo imediato.

## Ícone

Opções geradas (192×192, branco em transparente): A) P negrito, B) logo-mark
simplificado, C) silhueta de corredor. Recomendado: **A**. B tem detalhe demais
(fica ilegível a 24 px); C é genérico (igual a dezenas de apps e ao ícone do
próprio Samsung Health) e não reforça a marca. A já está no branch
(`assets/images/notification-icon.png`).

## Próximos passos

1. Aprovar este spec.
2. Fase 1 (JS): canal novo, textos PT-BR, `setColorized(false)`, deep link.
3. Fase 2 (nativo): módulo local com cronômetro, métricas e ações; build e
   teste no Galaxy A12.
4. Fase 3: Live Activity iOS.

## Implementação (fase 1 + 2)

- Conteúdo e cadência: `lib/workoutNotificationContent.ts` (testado em
  `lib/workoutNotificationContent.test.ts`). Atualiza na hora ao pausar/retomar;
  fora isso só quando o texto muda e passaram 15 s ou 100 m.
- Hook `hooks/useWorkoutNotification.ts`, chamado na tela de treino.
- Módulo local `modules/workout-notification` (Kotlin, autolink do Expo, sem
  config plugin: o receiver vem no manifest do próprio módulo). Substitui a
  notificação do foreground service do `expo-location` pelo mesmo id, no mesmo
  canal (não criei o canal `workout-live`).
- Ações: Pausar/Retomar via broadcast; Finalizar abre o app e chama o mesmo
  fluxo do botão de finalizar (pausa + confirmação). Finalizar aparece também
  durante a corrida, não só pausado.
- Tocar na notificação traz o app para frente (a tela de treino já é a do topo);
  não usa deep link.
- Sem a build nova o módulo é opcional: a notificação estática continua, agora
  sem o card colorido.
