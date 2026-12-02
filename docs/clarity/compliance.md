# Microsoft Clarity — checklist de conformidade

O Clarity só é inicializado depois que o usuário aceita (opt-in). Se ele recusar, perguntamos de novo depois de 7 dias (no máximo 3 vezes) e paramos de perguntar assim que ele aceitar. O usuário pode mudar isso a qualquer momento em Perfil > Privacidade. A escolha fica salva no AsyncStorage. Sem IDFA, sem ATT e sem rastreamento entre apps.

## Apple — App Privacy (App Store Connect)

- [ ] Usage Data > Product Interaction: coletado, finalidade Analytics.
- [ ] Diagnostics (Performance Data / Other Diagnostic Data): coletado, finalidade Analytics.
- [ ] Marcar como **não vinculado à identidade** (Not Linked to You). O ID enviado é o UUID interno do Supabase, nunca e-mail, nome ou telefone.
- [ ] Marcar **sem rastreamento** (Used for Tracking: não).
- [ ] Não usar IDFA nem pedir ATT (AppTrackingTransparency).

## Google Play — Data safety

- [ ] App activity > App interactions: coletado, finalidade Analytics, opcional (o usuário pode recusar).
- [ ] App info and performance (crash logs / diagnostics): coletado, finalidade Analytics.
- [ ] Coletor terceiro: Microsoft Clarity.
- [ ] Dados criptografados em trânsito: sim.
- [ ] Usuário pode pedir exclusão: sim (pelo fluxo de exclusão de conta + suporte).
- [ ] Não compartilhado para publicidade.

## Política de privacidade

- [ ] Citar o Microsoft Clarity como ferramenta de análise de uso.
- [ ] Finalidade: entender como o app é usado para melhorar a experiência.
- [ ] Explicar a gravação de sessão (session replay) com mascaramento de dados sensíveis e pausa em telas sensíveis.
- [ ] Informar que só acontece com consentimento e que dá para desligar em Perfil > Privacidade.
- [ ] Link para a política da Microsoft: https://privacy.microsoft.com/privacystatement
- [ ] Revisar `content/legal/privacyData.ts` (já recebeu menção ao Clarity nesta branch).

## Telas com gravação pausada

A gravação é pausada (`Clarity.pause()`) enquanto o usuário está nestas telas e retomada ao sair (`lib/clarityScreens.ts`):

| Tela | Motivo |
|---|---|
| Login, Cadastro, EsqueciSenha, NovaSenha, VerificarEmail, AuthCallback | campos de e-mail e senha |
| MinhaConta | dados da conta, foto de perfil, exclusão de conta |
| FrequenciaCardiaca, CintaCardiaca | dados de saúde (FC, zonas) |
| ConsentimentoSaude | Health Connect / Apple Health |
| Dispositivos, Relogios | conexão com relógios e dados de saúde |

## Pendências conhecidas

- Treino e CorridaLivre (mapa, rota GPS, FC ao vivo) e ResumoTreino ainda **não** estão pausadas nem mascaradas. Precisam de pausa ou de máscara por view antes de liberar para produção.
- A foto de perfil na tela Perfil não está mascarada.
- Texto de localização e zonas de FC fora das telas acima precisam ser revisados.
