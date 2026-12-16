# Prompt: ativar Activity Details no portal do Garmin

Cole tudo abaixo da linha na LLM do navegador, já logado no portal de desenvolvedor do Garmin
(conta do app Paceless).

Já foi feito pelo terminal:
- O webhook `watch-webhook` em produção já entende os detalhes da atividade (push e ping).
- O banco de produção já tem as colunas para guardar velocidade, altitude, distância e cadência.

---

Você está no portal de desenvolvedor do Garmin (Garmin Connect Developer Program), logado na
conta do app Paceless. Objetivo: fazer o Garmin enviar os **Activity Details** (GPS, frequência
cardíaca, velocidade, altitude e cadência por segundo) para o mesmo webhook que já recebe o
resumo das atividades.

Regras:
- Não altere nenhuma outra configuração além das descritas aqui.
- Não crie app novo, não gere chave nova, não troque consumer key nem secret.
- Não mostre, copie para o chat nem reescreva o token que aparece na URL do webhook. Só reaproveite
  a URL que já está cadastrada.
- Se algo for diferente do esperado, pare e me descreva o que está na tela antes de agir.

Passos:
1. Abra https://apis.garmin.com/tools/endpoints (Endpoint Configuration). Se houver mais de um
   app/ambiente, escolha o app Paceless de **produção**. Se só existir o de avaliação, use esse e
   me avise.
2. Localize a linha **Activities** (resumo das atividades). Ela já deve estar habilitada, apontando
   para uma URL que começa com
   `https://twfqvvfpnspbdaytrerm.supabase.co/functions/v1/watch-webhook?provider=garmin&token=`.
   Confirme isso sem copiar o token para o chat.
3. Localize a linha **Activity Details**:
   - Habilite.
   - Escolha o modo **Push** (dados enviados direto no corpo). Se só houver Ping, use Ping.
   - Na URL, cole exatamente a mesma URL da linha Activities (mesmo token).
4. Não mexa em Manually Updated Activities, Move IQ, Activity Files, Dailies, Sleep etc.
5. Salve.
6. Verifique em **Permissions/User Permissions** do app se a permissão de atividades ("Activity
   Export" ou equivalente) está ativa. Só me informe; não mude.
7. Se o portal tiver **Data Generator**, **Summary Resender** ou **Backfill** para Activity
   Details, dispare um envio de teste de Activity Details para o usuário conectado mais recente e
   me diga a hora em que disparou.

Ao final, me responda:
- Ambiente usado (produção ou avaliação).
- Activity Details: habilitado? modo (Push/Ping)? URL igual à de Activities (sim/não, sem mostrar
  o token)?
- Estado da permissão de atividades.
- Se disparou envio de teste, a hora e o resultado mostrado na tela.
- Qualquer aviso ou erro que tenha aparecido.
