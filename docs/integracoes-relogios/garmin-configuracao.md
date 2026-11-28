# Garmin: configuração para receber as chaves

Checklist do que configurar quando o Garmin Connect Developer Program liberar o app. O código já está pronto
atrás da flag `EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED`. Nenhuma chave vai no app: tudo fica em `supabase secrets`
e é lido só pelas Edge Functions.

## Secrets do Supabase

| Secret | De onde vem | Uso |
| --- | --- | --- |
| `GARMIN_CLIENT_ID` | Portal Garmin (Consumer Key) | Autorização e troca/refresh de token |
| `GARMIN_CLIENT_SECRET` | Portal Garmin (Consumer Secret) | Troca/refresh de token (vai no body, form-urlencoded) |
| `GARMIN_WEBHOOK_TOKEN` | Gerado por nós (`openssl rand -hex 32`) | Vai na query da URL de notificação; o webhook recusa sem ele |
| `WATCH_CALLBACK_URL` | Nós | URL pública da `watch-oauth-callback` (compartilhada entre marcas) |
| `WATCH_TOKEN_KEY` | Gerado por nós (`openssl rand -base64 32`) | Chave AES-GCM de 32 bytes que criptografa access/refresh token no banco |

```bash
supabase secrets set \
  GARMIN_CLIENT_ID=... \
  GARMIN_CLIENT_SECRET=... \
  GARMIN_WEBHOOK_TOKEN=$(openssl rand -hex 32) \
  WATCH_CALLBACK_URL=https://<project-ref>.supabase.co/functions/v1/watch-oauth-callback \
  WATCH_TOKEN_KEY=$(openssl rand -base64 32)
```

Sem qualquer um deles, as funções respondem `integration_not_configured` (503) e o app mostra
"Integração não configurada".

`WATCH_TOKEN_KEY` não pode mudar depois que houver conexões: trocar a chave invalida os tokens salvos e os
usuários precisam reconectar. A migration `20261128120000_watch_tokens_encrypted.sql` apaga linhas em texto puro e
impõe o prefixo `v1.` nas colunas de token.

## Portal da Garmin

- **Redirect URI (OAuth2 PKCE):** `https://<project-ref>.supabase.co/functions/v1/watch-oauth-callback?provider=garmin`.
  Precisa bater exatamente com o `redirect_uri` enviado no authorize e na troca do código.
- **APIs a habilitar:** Activity API (resumo de atividades) e Training API (envio de treinos). Health API não é usada.
- **Endpoints de notificação (Endpoint Configuration):** use **Push** (não Ping) para:
  - `Activities` (summary): `https://<project-ref>.supabase.co/functions/v1/watch-webhook/garmin/<GARMIN_WEBHOOK_TOKEN>` (o portal da Garmin descarta query string, por isso provider e token vão no caminho; a query continua aceita)
  - `Deregistrations`: a mesma URL.
  - `User Permissions Change`: a mesma URL (o payload é aceito e ignorado por enquanto).
  Ping também funciona para atividades (o webhook busca o `callbackURL`), mas só aproveita a primeira atividade
  de cada callback; prefira Push.
- **Permissões que o usuário precisa aceitar:** `ACTIVITY_EXPORT` (importar corridas) e `WORKOUT_IMPORT` (enviar treinos).
  Sem `WORKOUT_IMPORT`, o envio de treino responde `permission_missing` (412).

## Deploy das funções

`watch-oauth-callback` e `watch-webhook` são chamadas pela Garmin sem JWT do Supabase:

```bash
supabase functions deploy watch-oauth-callback --no-verify-jwt
supabase functions deploy watch-webhook --no-verify-jwt
supabase functions deploy watch-oauth-start watch-send-workout watch-disconnect
```

## Endpoints da Garmin usados no código

| Etapa | Endpoint |
| --- | --- |
| Autorização | `GET https://connect.garmin.com/oauth2Confirm` (PKCE S256, `state`) |
| Token e refresh | `POST https://connectapi.garmin.com/di-oauth2-service/oauth/token` |
| ID do usuário | `GET https://apis.garmin.com/wellness-api/rest/user/id` |
| Desconectar | `DELETE https://apis.garmin.com/wellness-api/rest/user/registration` |
| Criar treino | `POST https://apis.garmin.com/workoutportal/workout/v2` |
| Apagar treino | `DELETE https://apis.garmin.com/training-api/workout/v2/{workoutId}` |
| Agendar treino | `POST https://apis.garmin.com/training-api/schedule/` |

Notas da especificação OAuth2 PKCE da Garmin:

- Access token vale 24 h (`expires_in: 86400`); refresh token cerca de 90 dias (`refresh_token_expires_in`).
- Cada refresh devolve um refresh token novo, que substitui o anterior (o código já grava o novo).
- Renovamos 10 min antes de expirar, como a Garmin recomenda (600 s ou mais).
- O webhook precisa responder rápido (cerca de 30 s). Se algum evento falhar, respondemos 500 para a Garmin
  reenviar; a gravação de atividade é idempotente (`user_id, source, external_id`).

## Como testar depois das chaves

1. Ligar a flag num build de preview e tocar em "Conectar" Garmin no Perfil.
2. Conferir que volta para `paceless://watches?provider=garmin&status=ok` e o card mostra "Conectado".
3. Gravar uma corrida no relógio e ver a linha em `activities` com `source = 'garmin'`.
4. Enviar um treino futuro e conferir no calendário do Garmin Connect.
5. Desconectar e conferir que o app some da lista de apps conectados no Garmin Connect.
