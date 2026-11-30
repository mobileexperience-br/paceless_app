# Política de Privacidade do Paceless

Última atualização: 30 de novembro de 2026

Esta política explica quais dados pessoais o aplicativo Paceless coleta, para
que usa, com quem compartilha, por quanto tempo guarda e como você exerce seus
direitos. Ela segue a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD) e
as regras das plataformas parceiras, como a Garmin.

## 1. Quem somos

O Paceless é um aplicativo de treino de corrida para iniciantes. O controlador
dos seus dados pessoais é:

- **Razão social:** PEDRO HENRIQUE ARAUJO DIAS - ME
- **CNPJ:** 34.161.561/0001-94
- **Contato de privacidade:** contato@mxpbr.com.br
- **Encarregado pelo tratamento de dados (DPO):** Pedro Henrique Araújo Dias, pelo e-mail contato@mxpbr.com.br

## 2. Resumo

- Usamos seus dados para montar seu plano de treino, registrar seus treinos e
  mostrar sua evolução.
- **Não vendemos seus dados** e não os compartilhamos para que outros os vendam.
- Não usamos publicidade, rastreamento entre apps nem ferramentas de análise
  de comportamento que enviem dados para fora do aparelho.
- **Dados vindos da Garmin não são usados com inteligência artificial** nem
  para treinar modelos.
- Você pode ver, corrigir, exportar e apagar seus dados, desconectar o relógio
  e excluir a conta a qualquer momento.

## 3. Dados que coletamos

### 3.1 Dados que você informa

| Dado | Obrigatório? | Para quê |
|---|---|---|
| E-mail e senha, ou identificador do login com Google ou Apple | Sim, para ter conta | Criar e acessar sua conta |
| Nome | Sim | Identificar você no app |
| Foto de perfil | Não | Exibir no seu perfil |
| Respostas do onboarding: objetivo, nível de experiência, dias e frequência de treino, interesse em musculação | Sim | Montar e adaptar seu plano |
| Data de nascimento, sexo, altura e peso | Não | Personalizar plano e métricas |
| CPF | Não | Identificação do titular da conta |
| Sensação de esforço após o treino | Não | Ajustar o plano |
| Refeições (tipo, nome, calorias, macronutrientes, observações) e metas de nutrição | Não | Registro de alimentação |
| Anamnese: restrições alimentares e condições de saúde | Não | Personalizar orientações de nutrição |
| Preferências de notificação (dias e horários de lembrete) | Não | Enviar lembretes de treino |

### 3.2 Dados gerados pelo uso do app

| Dado | Como é coletado | Para quê |
|---|---|---|
| Localização precisa (GPS) | Do aparelho, com sua permissão, **somente enquanto um treino está em andamento**, inclusive com a tela bloqueada. Nunca fora de um treino | Medir distância e ritmo e desenhar a rota |
| Dados do treino: data, horário, duração, distância, ritmo, parciais por quilômetro, rota, tipo (corrida, caminhada ou musculação) | Ao salvar um treino | Histórico, evolução, conquistas e plano |
| Frequência cardíaca (média, máxima e amostras durante o treino) | De uma cinta ou sensor Bluetooth, de Apple Saúde/Health Connect ou do relógio conectado, se você escolher | Mostrar o esforço e enriquecer o histórico |
| Plano de treino, progresso semanal e conquistas | Gerados pelo app a partir das suas respostas e treinos | Funcionamento do plano |
| Token de notificação push e identificador do aparelho | Ao permitir notificações | Enviar lembretes e avisos |
| Status, validade e histórico da assinatura | Das lojas, via RevenueCat | Liberar recursos premium |
| Dados técnicos de atualização do app (versão, plataforma, endereço IP) | Ao baixar atualizações do app | Entregar correções e novas versões |

### 3.3 Dados de plataformas e relógios que você conecta

Só recebemos esses dados se você conectar o serviço por conta própria. Você
escolhe o que autorizar na tela de permissão de cada um.

| Origem | Dados recebidos | Dados enviados |
|---|---|---|
| Apple Saúde (HealthKit) | Treinos, distância, duração, frequência cardíaca | Treinos registrados no Paceless, se você permitir |
| Health Connect (Android) | Treinos, distância, duração, frequência cardíaca | Treinos registrados no Paceless, se você permitir |
| Garmin Connect (conexão direta) | Atividades: data, tipo, duração, distância, ritmo calculado, frequência cardíaca média e máxima e nome do aparelho | Treinos do seu plano, para aparecerem no calendário do relógio |
| Polar Flow (conexão direta, quando disponível) | Atividades (data, tipo, duração, distância, ritmo, frequência cardíaca, rota) | Treinos do seu plano, para aparecerem no relógio |
| COROS (conexão direta, quando disponível) | Atividades (data, tipo, duração, distância, ritmo, frequência cardíaca, rota) | Treinos do seu plano, para aparecerem no relógio |
| Sensores Bluetooth de frequência cardíaca | Batimentos por minuto durante o treino | Nada |

Os treinos, a distância, a duração e a frequência cardíaca lidos do Apple
Saúde ou do Health Connect são enviados e guardados no nosso servidor
(Supabase), vinculados à sua conta, para montar seu histórico e ajustar seu
plano. Eles não ficam só no aparelho.

A conexão direta com a Garmin está disponível. Os treinos do relógio Garmin
chegam ao nosso servidor enviados pela própria Garmin assim que sincronizam
com o Garmin Connect. Do relógio guardamos só o resumo da atividade, sem a
rota: data, tipo, duração, distância, frequência cardíaca média e máxima e
nome do aparelho, com o ritmo calculado a partir deles. Se a Garmin nos
enviar outros tipos de dado da sua conta (como resumos diários de saúde), o
servidor os recebe e os descarta na hora, sem guardar nem usar. Esse
recebimento momentâneo também é tratamento de dados e segue esta política. Polar e COROS continuam chegando
pelo Apple Saúde ou pelo Health Connect, e a conexão direta com elas (linhas
"quando disponível") valerá só a partir do lançamento.

Para manter a conexão direta, guardamos no servidor o identificador da sua
conta no fabricante e as chaves de acesso (tokens) que ele nos entrega. Essas
chaves ficam guardadas criptografadas, só no servidor, sem acesso pelo app, e
são apagadas quando você desconecta o relógio.

### 3.4 Uso limitado dos dados do Health Connect

O uso e a transferência de informações recebidas do Health Connect obedecem
à Política de Permissões do Health Connect, incluindo os Requisitos de Uso
Limitado.

Os dados obtidos pelo Health Connect são usados apenas para mostrar seu
histórico de treinos e ajustar seu plano, conforme as permissões que você
concedeu. Só os transferimos para oferecer ou melhorar esse recurso que você
usa no app (pelos prestadores que operam o app, seção 7), por segurança ou
para cumprir a lei. Não vendemos esses dados, não os usamos para publicidade
e não os usamos para avaliar crédito. Eles também não são usados para
treinar modelos de inteligência artificial.

Aplicamos as mesmas regras aos dados do Apple Saúde (HealthKit). Além disso,
conforme a diretriz 5.1.3 da App Store, não usamos nem compartilhamos dados
do HealthKit com terceiros para publicidade, marketing ou mineração de dados
e não guardamos esses dados no iCloud.

### 3.5 O que não coletamos

Não coletamos dados de cartão ou pagamento (a cobrança é feita pela Apple ou
pelo Google), contatos, mensagens, microfone, nem localização fora de um
treino. Não usamos identificador de publicidade.

## 4. Como usamos seus dados

- Criar e manter sua conta e autenticar seu acesso.
- Gerar, ajustar e mostrar seu plano de treino. O plano é gerado por regras
  fixas no nosso servidor, sem modelos de inteligência artificial.
- Registrar treinos, calcular métricas, mostrar histórico, evolução e conquistas.
- Importar treinos do relógio ou da plataforma de saúde e enviar treinos do
  plano para o calendário do relógio conectado.
- Enviar lembretes e avisos por notificação, conforme suas preferências.
- Gerenciar a assinatura e liberar recursos premium.
- Garantir a segurança do serviço, prevenir abuso e cumprir obrigações legais.

Não fazemos decisões automatizadas com efeito jurídico sobre você. O ajuste
do plano é automático, mas você pode revê-lo, refazê-lo ou nos pedir revisão.

## 5. Dados da Garmin

Esta seção vale para quem conectar uma conta Garmin Connect diretamente ao
Paceless. Quem não conecta, mas sincroniza o Garmin Connect com o Apple Saúde
ou o Health Connect, segue as regras da seção 3.3 para essas plataformas.

- **O que recebemos e enviamos:** recebemos as atividades que a Garmin nos
  envia (seção 3.3) e enviamos os treinos do plano para o calendário do seu
  relógio pela API de treinos da Garmin.
- **Como usamos:** mostrar suas corridas da Garmin no app, contá-las no plano
  de treino, ajustar o plano pelo seu histórico e enviar os treinos do plano
  para o seu relógio. Não usamos para nenhuma outra finalidade.
- **Quem processa:** os dados da Garmin ficam guardados no Supabase (nosso
  banco de dados e servidor, seção 7), vinculados à sua conta. Nenhum outro
  terceiro recebe dados da Garmin.
- **Sem venda:** não vendemos dados da Garmin e não os compartilhamos com
  ninguém para venda, publicidade ou marketing.
- **Sem inteligência artificial:** dados da Garmin não são processados por
  ferramentas de inteligência artificial e não são usados para treinar,
  ajustar ou avaliar modelos de IA, nossos ou de terceiros.
- **Acesso, correção, exportação e exclusão:** veja seus treinos importados
  no histórico do app. Para apagá-los, use "Desconectar e apagar importados"
  em Perfil > Relógios conectados > Garmin. Peça cópia ou correção pelo
  e-mail contato@mxpbr.com.br. Excluir a conta apaga todos os dados da Garmin
  guardados no Paceless. Treinos que enviamos ao calendário da Garmin ficam
  na sua conta Garmin; apague-os por lá, se quiser.
- **Retirar o consentimento:** desconecte a Garmin no app (Perfil > Relógios
  conectados > Garmin). Ao escolher "Desconectar", paramos de receber novos
  dados e apagamos as chaves de acesso, e os treinos já importados continuam
  no seu histórico. Ao escolher "Desconectar e apagar importados", apagamos
  também esses treinos. Você também pode revogar o acesso em Garmin Connect >
  Mais > Configurações > Apps conectados, o que faz a Garmin parar de nos
  enviar dados. Para apagar as chaves de acesso guardadas, desconecte também
  no app. Ao desconectar ou excluir a conta, também tentamos revogar o acesso
  na Garmin; se essa tentativa falhar, revogue em Garmin Connect pelo caminho
  acima.

As mesmas regras valerão para os dados da Polar e da COROS quando a conexão
direta com elas for lançada.

## 6. Bases legais (LGPD, arts. 7º e 11)

| Finalidade | Base legal |
|---|---|
| Conta, plano de treino, registro de treinos, notificações que você pediu | Execução de contrato (art. 7º, V) |
| Dados de saúde e atividade física: frequência cardíaca, peso, altura, anamnese, rota e localização durante o treino, dados de relógios e plataformas de saúde | Consentimento específico e destacado (art. 11, I), dado ao informar os dados, conceder a permissão do aparelho ou conectar o serviço. Você pode retirá-lo a qualquer momento |
| Data de nascimento, sexo e foto de perfil | Consentimento (art. 7º, I), ao informar os dados |
| CPF | Execução de contrato (art. 7º, V) e cumprimento de obrigação legal (art. 7º, II), quando aplicável |
| Assinatura, cobrança e prevenção a fraude | Execução de contrato e legítimo interesse (art. 7º, V e IX) |
| Segurança do serviço e atualizações do app | Legítimo interesse (art. 7º, IX) |
| Cumprir obrigações legais e defender direitos | Obrigação legal e exercício regular de direitos (art. 7º, II e VI; art. 11, II, a e d) |

Retirar o consentimento não afeta o que foi feito antes, mas pode impedir
recursos que dependem dele (por exemplo, sem GPS o app não registra a rota).

## 7. Com quem compartilhamos

Não vendemos seus dados. Só compartilhamos o necessário com os prestadores
abaixo, que tratam dados em nosso nome ou prestam o serviço que você escolheu
usar.

| Terceiro | Função | Dados envolvidos |
|---|---|---|
| Supabase Inc. | Banco de dados, autenticação, armazenamento de arquivos e funções de servidor | Todos os dados da conta, perfil, foto, treinos, plano, nutrição, relógios conectados e assinatura |
| RevenueCat Inc. | Gestão de assinaturas | Identificador do usuário, status e histórico de compra |
| Apple Inc. | Login com Apple (se escolhido), App Store, cobrança da assinatura, notificações (APNs), Apple Saúde | Dados do login, compra, token de notificação. Não enviamos à Apple os dados de saúde que lemos do Apple Saúde (eles vão para o nosso servidor, no Supabase). Os treinos que você registra no Paceless e decide exportar são gravados no Apple Saúde do próprio aparelho |
| Google LLC | Login com Google (se escolhido), Google Play, cobrança da assinatura, notificações (Firebase Cloud Messaging), Health Connect | Dados do login, compra, token de notificação. Não enviamos ao Google os dados de saúde que lemos do Health Connect (eles vão para o nosso servidor, no Supabase). Os treinos que você registra no Paceless e decide exportar são gravados no Health Connect do próprio aparelho |
| Expo (650 Industries, Inc.) | Serviço de notificações push (Expo Push) e distribuição de atualizações do app (EAS Update) | Token de notificação e texto do aviso; versão do app, plataforma e endereço IP |
| Garmin Ltd. | Integração direta com relógio Garmin, se você conectar | Identificador da conta Garmin, atividades que a Garmin nos envia, treinos do plano enviados ao relógio |
| Polar Electro Oy | Integração direta com relógio Polar, se você conectar (quando disponível) | Identificador da conta Polar, treinos do plano enviados ao relógio |
| COROS Wearables Inc. | Integração direta com relógio COROS, se você conectar (quando disponível) | Identificador da conta COROS, treinos do plano enviados ao relógio |

Também podemos divulgar dados quando a lei ou uma ordem judicial exigir.
Fabricantes de relógio e plataformas de saúde têm suas próprias políticas de
privacidade para os dados que guardam do lado deles.

## 8. Transferência internacional

Alguns prestadores (Supabase, RevenueCat, Expo, Apple, Google, Garmin e,
quando a conexão direta estiver disponível, Polar e COROS) podem armazenar ou processar dados fora do Brasil, em especial nos
Estados Unidos e na União Europeia. Essas transferências seguem o art. 33 da
LGPD, com base em cláusulas contratuais padrão e nas garantias de proteção
oferecidas por esses prestadores.

## 9. Por quanto tempo guardamos

| Dado | Retenção |
|---|---|
| Conta, perfil, foto, treinos, plano, nutrição e dados importados de relógios | Enquanto a conta existir. Apagados quando você exclui a conta |
| Chaves de acesso de relógios | Até você desconectar o relógio ou excluir a conta |
| Token de notificação | Até você desativar as notificações, sair da conta ou excluí-la |
| Status da assinatura | Enquanto a conta existir; apagado do nosso banco quando você exclui a conta |
| Cadastro de assinante no RevenueCat (identificador do usuário e histórico de compras) | Pode continuar no RevenueCat depois da exclusão da conta, conforme a política dele. Para pedir a remoção, escreva para contato@mxpbr.com.br |
| Registros de compra nas lojas (Google Play, App Store) | Guardados pela Apple e pelo Google conforme as políticas delas e os prazos fiscais |
| Registros técnicos do servidor (data, hora, endereço IP e tipo de requisição, nos logs de autenticação e de funções do Supabase) | Mantidos pelo Supabase por poucos dias, conforme a retenção de logs do plano contratado, e depois apagados automaticamente. Não mantemos outro registro de acesso |
| Cópias de segurança (backups) | Sobrescritas em até 30 dias após a exclusão |

Dados guardados só no aparelho (como o progresso do onboarding antes do
cadastro) ficam lá até você desinstalar o app ou concluir o cadastro, quando
migram para sua conta.

## 10. Seus direitos

Pela LGPD (art. 18), você pode pedir a qualquer momento:

- confirmação de que tratamos seus dados e acesso a eles;
- correção de dados incompletos, inexatos ou desatualizados;
- anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em
  desacordo com a lei;
- portabilidade (exportação) dos seus dados em formato legível por máquina;
- eliminação dos dados tratados com base no consentimento;
- informação sobre com quem compartilhamos seus dados;
- informação sobre a possibilidade de não consentir e suas consequências;
- revogação do consentimento;
- revisão de decisões tomadas só com base em tratamento automatizado.

### Como exercer

| O que você quer | Como fazer |
|---|---|
| Ver seus dados | No app: Perfil, Histórico, Plano e Nutrição |
| Corrigir | No app: Perfil > Minha conta (o e-mail e o CPF ficam bloqueados depois de salvos; para alterá-los, escreva para nós) |
| Exportar | Peça pelo e-mail contato@mxpbr.com.br. Enviamos seus dados em arquivo JSON |
| Retirar o consentimento | Revogue permissões (localização, saúde, Bluetooth, notificações) nos ajustes do aparelho, desconecte relógios no app ou apague os dados opcionais em Minha conta |
| Desconectar relógio ou plataforma de saúde | Apple Saúde e Health Connect: Perfil > Dispositivos conectados. Garmin, e Polar e COROS quando disponíveis: Perfil > Relógios conectados. Em ambos, escolha "Desconectar" (mantém os treinos importados) ou "Desconectar e apagar importados". Também dá para revogar nos ajustes da conta do fabricante |
| Apagar treinos importados | Na mesma tela de desconexão, escolha "Desconectar e apagar importados" |
| Excluir a conta e os dados | No app: Perfil > Minha conta > Excluir conta. Ou pelo e-mail contato@mxpbr.com.br, a partir do e-mail da conta. O passo a passo, o que é apagado e o que fica retido também estão na página pública de exclusão de conta: https://twfqvvfpnspbdaytrerm.supabase.co/storage/v1/object/public/public-site/paceless/exclusao-de-conta.pdf |

Respondemos em até 15 dias. Podemos pedir confirmação de identidade antes de
atender. Você também pode reclamar à Autoridade Nacional de Proteção de Dados
(ANPD), em gov.br/anpd.

**Importante:** excluir a conta não cancela a assinatura. Cancele na App Store
(Ajustes > seu nome > Assinaturas) ou no Google Play (Pagamentos e assinaturas
> Assinaturas) para não ser cobrado.

## 11. Permissões do aparelho

| Permissão | Quando pedimos | Se você negar |
|---|---|---|
| Localização | Ao iniciar o primeiro treino com GPS. Usada só durante um treino ativo, por um serviço em primeiro plano com notificação visível, para não perder a rota com a tela bloqueada. O app não pede permissão de localização em segundo plano | O app não registra rota nem distância por GPS |
| Saúde (Apple Saúde / Health Connect) | Ao conectar a plataforma | Treinos não são importados nem exportados |
| Bluetooth | Ao parear um sensor de frequência cardíaca | O treino é registrado sem frequência cardíaca |
| Notificações | Ao ativar lembretes | Você não recebe lembretes |
| Fotos e câmera | Ao escolher a foto de perfil. A câmera é usada apenas para tirar a foto de perfil, se você escolher | O perfil fica sem foto |

## 12. Segurança

Usamos conexão criptografada (HTTPS/TLS), controle de acesso por usuário no
banco de dados (cada pessoa só acessa os próprios dados), chaves de API e de
fabricantes guardadas só no servidor e nunca no app. Nenhum sistema é
totalmente seguro. Se ocorrer um incidente que possa trazer risco ou dano
relevante, avisaremos você e a ANPD, como manda a lei.

## 13. Crianças e adolescentes

O Paceless é destinado a maiores de 18 anos. Não coletamos de propósito dados
de menores. Se soubermos que coletamos, apagaremos os dados.

## 14. Mudanças nesta política

Podemos atualizar esta política. Mudanças relevantes serão avisadas no app
antes de entrarem em vigor, e pediremos novo consentimento quando a lei exigir.
A data no topo indica a versão vigente.

## 15. Contato

PEDRO HENRIQUE ARAUJO DIAS - ME · CNPJ 34.161.561/0001-94

E-mail: contato@mxpbr.com.br · Encarregado (DPO): Pedro Henrique Araújo Dias
