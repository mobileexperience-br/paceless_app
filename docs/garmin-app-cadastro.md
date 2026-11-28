# Cadastro do app na Garmin (Connect Developer Program)

Situação em 28/11/2026:
- Empresa **Mobile Experience BR** aprovada no programa em 24/11/2026 (conta do Pedro no Garmin Developer Portal).
- Termos do programa Garmin Connect Developer v9 aceitos pelo usuário em 28/11/2026.
- Nenhum app criado ainda. As chaves (Consumer Key / Consumer Secret) só existem depois de criar o app em *Apps > +Add app*.
- Lista de dados pedida ao Pedro no WhatsApp em 28/11/2026. Aguardando resposta.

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
