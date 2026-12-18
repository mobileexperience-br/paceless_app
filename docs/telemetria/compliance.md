# Telemetria: checklist de LGPD

Status: implementado em código e testado só no Supabase local. Nada em produção.

## Decisão do produto

Coletar traces detalhados (nível `full`) de todos os usuários por padrão, porque a base hoje é
pequena e precisamos diagnosticar falhas reais (cinta, sincronização, telas). Dados ficam no
Supabase e são apagados após 7 dias.

## Base legal

- Diagnóstico técnico: legítimo interesse (art. 7º, IX). Sem opt-in bloqueando a coleta.
- Direito de oposição (art. 18, § 2º): interruptor "Diagnóstico do app" em Preferências,
  ligado por padrão. Desligar para a coleta na hora e apaga o buffer local
  (`paceless:trace-buffer`); a escolha fica em `paceless:trace-consent = 'false'`.
- Política de privacidade atualizada (`content/legal/privacyData.ts`): dados coletados, base
  legal, operador (Supabase) e retenção de 7 dias.

### Teste de balanceamento (LIA) resumido

- Finalidade: encontrar e corrigir falhas do app. Legítima e concreta.
- Necessidade: sem trace detalhado não reproduzimos falhas de BLE e de rede no aparelho real.
  Minimização: scrub de PII, sem valores de filtros, corpo de resposta só formato (nomes e tipos).
- Expectativa do titular: compatível com o uso de um app; transparência via política e texto
  em Preferências.
- Salvaguardas: pseudônimo, retenção de 7 dias, acesso só por service role, oposição simples.

## Risco aberto: frequência cardíaca

- Leituras cruas de FC vão no nível `full` (decisão do produto). FC pode ser dado sensível
  (art. 5º, II, dado referente à saúde). O art. 11 não lista legítimo interesse como base.
- Mitigação possível sem mudar a coleta: tratar a FC no trace como parte do serviço pedido
  pelo usuário ao conectar a cinta (o usuário já autoriza o uso da cinta) e mantê-la ligada a
  pseudônimo com retenção de 7 dias.
- Pendente: advogado validar. Alternativas se não validar: consentimento específico ao
  conectar a cinta, ou só agregados de FC fora de sessões de teste.

## O que não coletamos

- Nome, e-mail, telefone, CPF, tokens, senhas, GPS/rotas, fotos, textos livres.
- `device_id` (MAC da cinta no Android) é bloqueado no scrub. Eventos de BLE devem mandar hash.
- Valores de filtros das queries (`id=eq.<redacted>`), caminhos de auth além do endpoint.

## Como garantimos

- Scrub no aparelho e de novo na Edge Function (`supabase/functions/_shared/trace/scrub.ts`,
  mesmo código nos dois lados).
- Chaves bloqueadas por token (`full_name`, `accessToken`, `lat`...), e-mail/JWT/CPF dentro de
  strings viram `<redacted>`, strings até 64 caracteres, profundidade até 4.
- Corpo de resposta só é lido em `full` ou em erro; em `full` só nomes e tipos das colunas da
  1a linha, nunca valores.
- RLS ligado e sem policies na tabela e em cada partição; `anon`/`authenticated` sem grant.
  Só a função escreve.

## Retenção

- 7 dias para tudo. `app_traces` é particionada por dia (`created_at`, UTC); o job pg_cron
  `app-traces-partitions` cria as partições dos próximos dias e apaga as com 7 dias ou mais
  (`drop table`, sem `delete` linha a linha).
- Exclusão de conta apaga as linhas (`on delete cascade` em `auth.users`).
- Traces antes do cadastro (sem `user_id`) são ligados à conta pelo `install_id` nas últimas 24 h.

## Controles operacionais

- Kill switch: `update trace_config set enabled = false`.
- Baixar o volume: `update trace_config set default_level = 'sampled', sample_rate = 0.1`.
- Por usuário: `trace_overrides` com `off` ou `sampled` e prazo (`expires_at`).

## Riscos residuais

- Mensagens de erro e pilhas podem conter texto inesperado; mitigado pelo corte em 64
  caracteres e pelos regex. Revisar amostras após o primeiro teste real.
- `install_id` + modelo + versão podem reidentificar em base pequena; aceito por ser
  pseudônimo e com retenção curta.

## Pendente antes de produção

- Validação jurídica do legítimo interesse e da FC (seção acima).
- Validar com o Pedro o texto da tela de Preferências.
