# Conta de revisão das lojas (Play / App Store)

Conta criada em 2026-11-30 no Supabase de **produção** (`twfqvvfpnspbdaytrerm`) para os revisores do Google Play e da App Store.

## Credenciais

- E-mail: `review@paceless.test`
- Senha: **não fica no repositório**. Está num arquivo local de segredos do operador (fora do repositório, `chmod 600`, formato `EMAIL=...` / `PASSWORD=...`).
- No Play Console: App content > App access > "All or some functionality is restricted" > adicionar instruções com esse e-mail e a senha. Na App Store Connect: App Review Information > Sign-in required.
- O domínio `.test` não recebe e-mail: redefinição de senha e códigos por e-mail (OTP) não funcionam nessa conta. Não mude a senha sem atualizar as lojas.
- Senha rotacionada em 2026-11-30 pela Auth Admin API (`PUT /auth/v1/admin/users/{id}`). A senha atual fica só em `~/.secrets/paceless/review-account.txt`; a antiga não funciona mais. Atualizar as lojas com a senha nova.
- Login por e-mail e senha na tela "Já tem uma conta? Entrar". Não usa Google.

## Como foi criada

- O signup público (`/auth/v1/signup` com a anon key) rejeita domínio `.test` (`email_address_invalid`).
- Por isso foi criada pela Auth Admin API (`POST /auth/v1/admin/users` com a service role, `email_confirm: true`), igual às contas `qa+...@paceless.test`. E-mail já confirmado; login validado pela API de auth.
- User id: `96293ea1-51de-4db3-841a-b4f992a63104`.

## O que a conta tem

- Onboarding concluído no Galaxy A12 (respostas: completar 5 km, 3 dias, segunda/quarta/sexta, iniciante; dados pessoais pulados).
- `profiles`: `onboarding_completed_at` preenchido, `goal=complete_5k`, `level=beginner`, `training_days=[1,3,5]`.
- `user_plans`: plano "Rumo aos 5 km" ativo, semana 1 de 8, início 2026-11-30; 8 linhas em `user_plan_workouts` (2 semanas liberadas).
- Ao entrar, cai direto no Início com o próximo treino.
- Sem relógio, Health Connect ou Apple Saúde conectados; sem atividades.

## Premium

- Sem assinatura (`subscriptions` vazia). Não é necessário agora: o paywall está desativado nos builds.
- Se o paywall for reativado antes da revisão, conceder o entitlement `premium` a essa conta no RevenueCat (promocional) ou orientar o revisor.

## Cuidados

- Não apagar a conta nem trocar a senha durante uma revisão em andamento.
- Antes do reset de produção, recriar a conta seguindo esta página.
