# Telemetria: checklist de LGPD

Status: implementado só em código e testado no Supabase local. Nada em produção.

## Base legal e consentimento

- Base: consentimento (art. 7, I) e, para FC, consentimento específico (art. 11, I).
- Interruptor "Diagnóstico do app" em Preferências, desligado por padrão.
- Desligar para a coleta na hora e apaga o buffer local (`paceless:trace-buffer`).
- Modo `full` só para testadores que aceitaram por escrito, com prazo em `trace_overrides.expires_at`.

## O que não coletamos

- Nome, e-mail, telefone, CPF, tokens, senhas, GPS/rotas, fotos, textos livres.
- `device_id` (MAC da cinta no Android) é bloqueado no scrub. Eventos de BLE devem mandar hash.
- Valores de filtros das queries (`id=eq.<redacted>`), caminhos de auth além do endpoint.

## Como garantimos

- Scrub no aparelho e de novo na Edge Function (`supabase/functions/_shared/trace/scrub.ts`,
  mesmo código nos dois lados).
- Chaves bloqueadas por token (`full_name`, `accessToken`, `lat`...), e-mail/JWT/CPF dentro de
  strings viram `<redacted>`, strings até 64 caracteres, profundidade até 4.
- Corpo de resposta só é lido em `full` ou em erro; em `full` só nomes e tipos das colunas da 1a linha, nunca valores (decisão: texto livre, notas e métricas de treino não saem do aparelho pelo trace de chamadas).
- RLS ligado e sem policies; `anon`/`authenticated` sem grant. Só a função escreve.

## Retenção

- 14 dias (`mode = 'sampled'`), 30 dias (`mode = 'full'`), job `app-traces-retention` no pg_cron.
- Exclusão de conta apaga as linhas (`on delete cascade` em `auth.users`).
- Traces antes do cadastro (sem `user_id`) são ligados à conta pelo `install_id` nas últimas 24 h.

## Riscos residuais

- Mensagens de erro e pilhas podem conter texto inesperado; mitigado pelo corte em 64
  caracteres e pelos regex. Revisar amostras após o primeiro teste real.
- `install_id` + modelo + versão podem reidentificar em base pequena; aceito por ser
  pseudônimo e com retenção curta.

## Pendente antes de produção

- Atualizar a política de privacidade com o texto da `spec.md`, seção 7.
- Validar com o Pedro o texto da tela de Preferências.
