# Cadastro do app na Garmin (Connect Developer Program)

Situação em 28/11/2026:
- Empresa **Mobile Experience BR** aprovada no programa em 24/11/2026 (conta do Pedro no Garmin Developer Portal).
- Termos do programa Garmin Connect Developer v9 aceitos pelo usuário em 28/11/2026.
- App **Paceless** criado em 28/11/2026 (Connect Developer - Starter, APIs Health, Activity e Training). Chave com status Approved.
- Client ID e Secret gravados como secrets do Supabase (GARMIN_CLIENT_ID, GARMIN_CLIENT_SECRET), junto com GARMIN_WEBHOOK_TOKEN e WATCH_TOKEN_KEY gerados por nós. Cópia local só em ~/.secrets/paceless/garmin.env (fora do repo). WATCH_TOKEN_KEY não pode mudar depois que houver usuários conectados.
- Política de privacidade (PDF) e logo publicados no bucket público `public-site` do Supabase:
  - https://twfqvvfpnspbdaytrerm.supabase.co/storage/v1/object/public/public-site/paceless/politica-de-privacidade.pdf
  - https://twfqvvfpnspbdaytrerm.supabase.co/storage/v1/object/public/public-site/paceless/logo-300.png
  Trocar pelo site mxpbr.com.br quando houver página.
- Dados da empresa recebidos do Pedro em 28/11/2026.

## Campos do formulário "Add App"

| Campo | Valor | Origem |
|---|---|---|
| App name | Paceless | decidido |
| OAuth redirect URL | `https://twfqvvfpnspbdaytrerm.supabase.co/functions/v1/watch-oauth-callback` | branch feat/watch-integrations |
| Description | App de treino de corrida para iniciantes que importa as corridas do relógio para o plano de treino | decidido |
| Uso dos dados | Associated with identifiable users | decidido |
| APIs | Activity API + Health API (dá para alterar depois no API Configuration Tool) | decidido |
| Branding image (URL, até 300x300) | ícone do app, hospedado em URL pública | decidido (falta hospedar) |
| Vender dados a terceiros | **No** (o formulário vem marcado "Yes" por padrão) | decidido |
| Finalidade dos dados | Mostrar corridas no app, contar no plano de treino e ajustar o plano pelo histórico | decidido |
| Programa | Connect Developer - Starter | decidido |
| Full Legal Company Name | PEDRO HENRIQUE ARAUJO DIAS - ME (CNPJ 34.161.561/0001-94) | Pedro 28/11 |
| Company Website | https://www.mxpbr.com.br | Pedro 28/11 |
| Contact Phone Number | +55 61 99218-4519 | Pedro 28/11 |
| Link da política de privacidade | ? (se não houver, montamos e publicamos) | Pedro |

## Decisões tomadas pelo usuário
- Logo: o do app.
- Dados da Garmin não são vendidos.
- Dados da Garmin não são usados com IA. A Garmin proíbe usar os dados para treinar modelos e exige consentimento extra para qualquer processamento por IA.
- A política de privacidade precisa citar: uso dos dados da Garmin, todos os terceiros (Supabase, RevenueCat, Expo etc.), que não há venda, e como acessar, corrigir, apagar e exportar dados e retirar o consentimento.

## Próximos passos
1. Pedro responde razão social, CNPJ, site, telefone, e-mail LGPD, DPO e o link da política, se houver.
2. Montar e publicar a política de privacidade (se ele não tiver) e hospedar o logo.
3. Preencher o formulário, revisar com o usuário e criar o app. Guardar as chaves só como secrets do Supabase, nunca no app.
4. Reativar o Supabase, aplicar as migrations e publicar as funções da branch feat/watch-integrations, ligar a flag e gerar um build para os testadores do Pedro.

Observação: a senha da conta Garmin foi enviada em texto pelo WhatsApp. Sugerir ao Pedro trocá-la.

## Produção configurada em 28/11/2026
- Supabase reativado.
- Migrations `watch_connections` e `watch_tokens_encrypted` aplicadas no banco de produção.
- Funções publicadas a partir da branch feat/watch-integrations: watch-oauth-start, watch-oauth-callback (sem JWT), watch-webhook (sem JWT), watch-send-workout, watch-disconnect e delete-account (versão que também desconecta relógios).
- Secret extra: `WATCH_CALLBACK_URL`.
- Redirect do app na Garmin: `.../watch-oauth-callback?provider=garmin`.
- Endpoints de notificação (Activities, Deregistrations, User Permissions Change) ativos no API Configuration Tool, com URL `.../watch-webhook/garmin/<GARMIN_WEBHOOK_TOKEN>`. O portal descarta query string, por isso o token vai no caminho.
- Teste rápido: webhook responde 200 com o token certo e 401 com token errado.
- Falta: juntar a branch na main, ligar a flag EXPO_PUBLIC_WATCH_INTEGRATIONS_ENABLED, gerar build e testar a conexão real com um relógio.
