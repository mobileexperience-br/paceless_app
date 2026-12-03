# Retomada de treino: UX de retorno, pausa e bloqueio

## Problema relatado

O usuário fechou o app no meio do treino, voltou pela Agenda e escolheu retomar. A tela abriu
com "PAUSADO", cronômetro 00:00:05, tempo total 00:00:30, e todos os controles apagados
(tela bloqueada). Ele tocou no play e nada aconteceu. Não ficou claro que a tela estava
bloqueada, nem por que o treino estava pausado.

## Causas no código

1. **Volta bloqueado.** `locked` é persistido na sessão ativa (`lib/activeSession.ts`,
   campo `locked`, gravado por `useActiveSessionSync`) e restaurado em
   `app/(app)/workout/[id].tsx`: `useState(resumed?.session.locked ?? false)`. Se o usuário
   bloqueou a tela antes de o app morrer, ele volta bloqueado.
2. **Volta pausado (correto, mas sem explicação).** `restoreStopwatch` congela o tempo
   ativo em `updatedAt` e devolve `startedAt: null`, ou seja, pausado. O tempo total
   (`useWallClock(wallStartMs)`) continua contando desde o início real, por isso 00:00:05 vs
   00:00:30. Nada na tela diz "pausado porque o app foi fechado".
3. **Toque silencioso.** Em `components/workout/WorkoutControls.tsx`, play e parar usam
   `disabled={locked}`; o `Pressable` desabilitado não dispara nenhum callback, então não há
   toast, vibração nem animação. `SlideToFinish disabled={locked}` e `WorkoutTopBar
   disabled` idem. A única pista é o texto pequeno "Segure para desbloquear" e a opacidade.
4. **Contexto perdido no caminho da Agenda.** Quando a decisão já foi tomada fora da tela
   (`decided=1` em `useResumableWorkout`), a tela abre direto, sem nenhum aviso de estado.

## Referências de mercado (resumo)

- **Strava / Nike Run Club:** após o app ser encerrado, reabrem a gravação pausada e mostram
  claramente "Retomar" e "Finalizar"; nunca retomam a contagem sozinhos.
- **Apple Workout / Garmin:** o bloqueio (Water Lock / trava de botões) é sempre óbvio:
  qualquer toque mostra a instrução de desbloqueio. Bloqueio é um estado de sessão, não
  sobrevive a reinício de app/dispositivo.

Padrão adotado: voltar **pausado e desbloqueado**, com aviso explícito, e toque em controle
bloqueado sempre dá feedback.

## Fluxo proposto

### Estados

| Estado | Como entra | Controles |
|---|---|---|
| Retomado-pausado | reabertura após app fechado | desbloqueados; banner de retomada visível |
| Rodando | tocar play | normais; banner some |
| Bloqueado | tocar cadeado | apagados, mas tocáveis para dar feedback |

### Ao reabrir (app foi fechado)

1. Sempre restaurar com `locked = false` (ignorar `session.locked` na restauração).
2. Continua pausado (sem mudança em `restoreStopwatch`).
3. Mostrar banner acima dos controles, enquanto pausado e até o primeiro play:
   - Título: **"Treino pausado"**
   - Texto: **"O app foi fechado e pausamos seu treino. Toque em continuar quando estiver pronto."**
   - Ações: **"Continuar"** (primária, chama `resume`) e **"Finalizar"** (chama `requestFinish`).
4. O play grande também retoma; ao retomar, banner some.
5. Vale tanto para o caminho com diálogo "Retomar treino?" quanto para `decided=1` (Agenda).

### Toque em controle bloqueado

- Play, parar, slider e topo deixam de usar `disabled` para bloqueio; o handler checa
  `locked` e, se bloqueado, chama `onLockedPress`.
- Feedback: vibração curta (`Vibration.vibrate(40)` do react-native, sem lib nova), shake do
  botão de cadeado (`Animated`, como o hold atual) e mensagem temporária (~2 s) no lugar do
  hint: **"Tela bloqueada. Segure o cadeado para desbloquear."**
- Leitor de tela: `accessibilityState={{ disabled: locked }}` mantido e
  `accessibilityHint` "Tela bloqueada. Segure o cadeado para desbloquear."
- Ao desbloquear com sucesso: vibração curta e hint some.

### Haptics

Sem vibração por enquanto. Testado no aparelho (2026-12-02): `Vibration.vibrate` derruba o app
porque o build nativo não declara `android.permission.VIBRATE`, e adicionar a permissão muda o
runtime (não é OTA). O feedback fica só no shake do cadeado e na mensagem. Vibração/haptics
volta junto com o próximo build nativo, se for desejado.

## Escopo

- Arquivos: `app/(app)/workout/[id].tsx`, `components/workout/WorkoutControls.tsx`,
  `components/workout/SlideToFinish.tsx` (aceitar `onLockedPress`), um componente novo
  `components/workout/ResumeBanner.tsx` com tokens do tema e ícone lucide.
- Sem lib nova, sem mudança nativa, sem mudança em `package.json` (fingerprint estável, OTA).
- Fora de escopo: mudar a lógica de expiração/descarte, `restoreStopwatch`, diálogo de
  retomada existente.

## Critérios de aceite

1. Bloquear a tela, matar o app, reabrir e retomar: tela abre **pausada e desbloqueada**,
   com o banner "Treino pausado" e os botões "Continuar" e "Finalizar".
2. "Continuar" (ou play) retoma o cronômetro ativo a partir do valor congelado e esconde o
   banner; "Finalizar" abre o fluxo normal de finalização.
3. Mesmo comportamento entrando pela Agenda (`decided=1`) e pelo diálogo "Retomar treino?".
4. Com a tela bloqueada, tocar play, parar, topo ou arrastar o slider: nada muda no treino,
   mas há vibração, shake do cadeado e a mensagem "Tela bloqueada. Segure o cadeado para
   desbloquear." por ~2 s.
5. Segurar o cadeado 1 s continua desbloqueando, com vibração de confirmação.
6. Pausar sem fechar o app não mostra o banner de retomada.
7. `npx tsc --noEmit` e `npx eslint .` limpos; arquivos com até 200 linhas; sem comentários
   em TS; textos em PT-BR; estilos só por tokens.
8. Fingerprint de runtime inalterado (OTA seguro).
