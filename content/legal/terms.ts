import { corraTermsSection } from './corraJunto';
import type { LegalContent } from './types';
import { corraJuntoEnabled } from '@/lib/featureFlags';

export const terms: LegalContent = {
  title: 'Termos de uso',
  updatedAt: '[DATA]',
  sections: [
    {
      heading: '1. Aceite',
      paragraphs: [
        'Ao criar uma conta ou usar o Paceless, você concorda com estes Termos e com a Política de Privacidade. Se não concordar, não use o app. O app é oferecido por [RAZÃO SOCIAL], CNPJ [CNPJ] ("Paceless", "nós").',
      ],
    },
    {
      heading: '2. O que é o Paceless',
      paragraphs: [
        'Aplicativo de corrida para iniciantes, com plano de treino, registro de atividades (com GPS) e conteúdo de acompanhamento. Alguns recursos são exclusivos de assinantes.',
      ],
    },
    {
      heading: '3. Conta',
      bullets: [
        'Você precisa ter pelo menos [18] anos [Advogado: definir].',
        'Informe dados verdadeiros e mantenha sua senha em segurança. Você é responsável pelo que acontece na sua conta.',
        'Você pode entrar com e-mail e senha, Google ou Apple.',
        'Você pode excluir a conta a qualquer momento em Perfil > Conta, ou pelo canal informado na Política de Privacidade.',
      ],
    },
    {
      heading: '4. Aviso de saúde e segurança',
      paragraphs: [
        'O Paceless não é um serviço médico e não substitui orientação de médico ou profissional de educação física. Consulte um profissional antes de começar ou mudar sua rotina de exercícios, principalmente se tiver condição de saúde, lesão, uso de medicamentos ou histórico cardíaco. Pare imediatamente se sentir dor, tontura ou mal-estar. Você corre por sua conta e risco e deve respeitar trânsito, clima, local e seus limites. Estimativas de distância e ritmo via GPS podem ter imprecisão.',
      ],
    },
    {
      heading: '5. Assinatura premium',
      bullets: [
        'Planos: mensal e anual, com preço e período exibidos na tela de assinatura antes da compra, em moeda local, conforme a loja.',
        'Pagamento: cobrado pela Apple (App Store) ou pela loja de apps do Android ao confirmar a compra.',
        'Renovação automática: a assinatura renova sozinha, pelo mesmo período e preço vigente, até que você a cancele. A cobrança da renovação ocorre em até 24 horas antes do fim do período atual (regra da Apple; no Android, conforme a loja).',
        'Cancelamento: feito por você na loja, e não pelo app. No iPhone: Ajustes > seu nome > Assinaturas. No Android: loja de apps > Pagamentos e assinaturas > Assinaturas. O acesso premium segue até o fim do período já pago.',
        'Reembolso: as lojas decidem e processam reembolsos, conforme as regras delas. [Advogado: conferir o direito de arrependimento de 7 dias (CDC art. 49) para compras digitais e como será tratado.]',
        'Teste grátis (se houver): [descrever duração e cobrança após o teste].',
        'Restaurar compras: use o botão "Restaurar compras" na tela de assinatura.',
        'Mudança de preço: avisaremos conforme exigido pela loja e pela lei.',
        'Excluir a conta não cancela a assinatura.',
      ],
    },
    {
      heading: '6. Uso permitido',
      paragraphs: [
        'Você concorda em não: usar o app de forma ilegal; tentar burlar limites de assinatura, acessar dados de outras pessoas ou atacar a infraestrutura; fazer engenharia reversa na medida proibida por lei; usar robôs ou extração automatizada de dados.',
      ],
    },
    {
      heading: '7. Propriedade intelectual',
      paragraphs: [
        'O app, a marca Paceless, os textos, planos e o design são de [RAZÃO SOCIAL] ou licenciados a nós. Concedemos a você licença pessoal, limitada, revogável e não exclusiva para usar o app. Os dados dos seus treinos continuam sendo seus; você nos autoriza a tratá-los para operar o app, conforme a Política de Privacidade.',
      ],
    },
    {
      heading: '8. Disponibilidade e mudanças',
      paragraphs: [
        'Buscamos manter o app disponível, mas não garantimos funcionamento ininterrupto. Podemos alterar, suspender ou encerrar recursos, avisando quando razoável. Podemos atualizar estes Termos; mudanças relevantes serão avisadas no app. Se continuar usando após o aviso, você concorda com a nova versão.',
      ],
    },
    {
      heading: '9. Limitação de responsabilidade',
      paragraphs: [
        'Na medida permitida pela lei, não respondemos por lesões, danos ou perdas decorrentes do uso do app ou de exercícios feitos por você, nem por falhas de terceiros (lojas, GPS, rede). Isso não afasta direitos que a lei de defesa do consumidor garante a você. [Advogado: validar redação.]',
      ],
    },
    {
      heading: '10. Encerramento',
      paragraphs: [
        'Você pode parar de usar o app e excluir a conta quando quiser. Podemos suspender ou encerrar contas que violem estes Termos.',
      ],
    },
    {
      heading: '11. Lei aplicável e foro',
      paragraphs: [
        'Lei brasileira. Foro: o do domicílio do consumidor, conforme o CDC. [Advogado: confirmar.]',
      ],
    },
    {
      heading: '12. Contato',
      paragraphs: ['[RAZÃO SOCIAL] · [E-MAIL DE CONTATO]'],
    },
    {
      heading: '13. Termos da Apple',
      paragraphs: [
        'Se você usa o app no iOS, a Apple não é parte destes Termos, não presta suporte ao app e não responde por reclamações sobre ele, salvo o que a lei exigir. [Advogado: avaliar se adota o EULA padrão da Apple em vez deste texto ou como complemento.]',
      ],
    },
    ...(corraJuntoEnabled ? [corraTermsSection] : []),
  ],
};
