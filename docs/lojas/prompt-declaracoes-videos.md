# Prompt: subir os vídeos no YouTube e preencher as declarações do Play

Cole tudo abaixo da linha na LLM do navegador. Os vídeos foram gravados no Galaxy A12 em 01/12/2026, com a conta do
revisor, e aprovados por um revisor crítico. Não aparecem senha nem dado pessoal.

---

Tarefa: subir 2 vídeos no YouTube como **não listados** e usar os links nas declarações do Play Console do app
**Paceless**. Não pare para confirmar cada passo. Pare só para: escolher arquivo (eu aprovo), senha, termo legal novo
ou erro que este roteiro não resolva.

**Proibido:**
- publicar vídeo como Público;
- clicar em "Enviar para revisão" no Play;
- mudar preços;
- apagar qualquer coisa.

## Parte 1: YouTube

Em <https://studio.youtube.com>, use **Criar › Enviar vídeos** para cada arquivo:

| Arquivo | Título |
|---|---|
| `/mnt/dados/projects/github/paceless_app/store/google-play/videos/fgs-location.mp4` | `Paceless - Foreground service (location) demo` |
| `/mnt/dados/projects/github/paceless_app/store/google-play/videos/health-connect.mp4` | `Paceless - Health Connect permissions demo` |

- **Público-alvo:** "Não, não é conteúdo para crianças".
- **Visibilidade:** **Não listado** (*Unlisted*).
- Copie o link de cada vídeo (`https://youtu.be/...`).

## Parte 2: Play Console › Paceless › Política e programas › Conteúdo do app

### Serviços em primeiro plano (Foreground service)

- **Tipo:** Localização (*location*). **Caso de uso:** "Other" / atualização de localização durante atividade
  iniciada pelo usuário (*user-initiated location updates during a workout*). Se houver opção mais específica como
  "Fitness / workout tracking", prefira ela.
- **Link do vídeo:** o do `fgs-location`.
- **Descrição:**

```
Paceless records runs and walks started by the user. When the user taps "Corrida livre" (Free run) or starts a planned workout, the app starts a location-type foreground service to record GPS route, distance and pace for the whole workout, including while the screen is off or the app is in the background. A persistent notification ("Paceless — treino em andamento" / workout in progress) is shown while the service runs, and the service stops as soon as the user finishes the workout. The app only uses while-in-use location (no background location permission). Interrupting the service would lose distance and route data, so the task cannot be deferred or paused by the system.
```

### Apps de saúde / Health Connect

- **Categoria do app:** Fitness / atividade física (*Fitness*).
- **Link do vídeo:** o do `health-connect`.
- **Justificativa por permissão** (cole a frase correspondente; se o campo for único, cole a lista toda):

```
READ_EXERCISE: Imports runs and walks recorded by watches and other apps (time, duration, type) to show history in Activities and adjust the training plan.
WRITE_EXERCISE: Writes runs and walks the user records in Paceless to Health Connect so they appear in the user's other health apps.
READ_DISTANCE: Reads distance of imported workouts to show mileage and pace in history and plan progress.
WRITE_DISTANCE: Writes the GPS-measured distance of workouts recorded in Paceless.
READ_HEART_RATE: Reads average and max heart rate of imported workouts to show effort and heart-rate zones in the workout summary.
WRITE_HEART_RATE: Writes heart rate captured by a Bluetooth heart-rate strap during workouts recorded in Paceless.
WRITE_EXERCISE_ROUTE: Writes the GPS route of runs and walks recorded in Paceless along with the workout.
```

- **Perguntas comuns, respostas fiéis:**
  - Vende ou transfere os dados de saúde? **Não.**
  - Usa os dados para publicidade? **Não.**
  - Usa para crédito ou seguro? **Não.**
  - Política de privacidade: `https://paceless.pages.dev/privacidade/`.
  - O app **não** pede leitura de rota (`READ_EXERCISE_ROUTE`) nem acesso a dados históricos ou em segundo plano. Se
    perguntar, responda "não".

Salve cada declaração.

## Parte 3: conferir

Abra a release de **produção** (AAB 10, 1.0.0) › **Revisar versão**. **Não** envie. Me entregue uma tabela com:
- os 2 links do YouTube;
- o status de cada declaração;
- a lista exata de erros e avisos que restarem.

O esperado é que reste só o que depende do dono da conta: status de trader e perfil de pagamentos.
