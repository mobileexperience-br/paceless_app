import type { LegalContent, LegalSection } from './types';

export const corraConduct: LegalContent = {
  title: 'Política de conduta do Corra Junto',
  updatedAt: '[DATA]',
  sections: [
    {
      heading: '1. Para quem é',
      paragraphs: [
        'O Corra Junto é só para maiores de 18 anos. A idade é conferida pela data de nascimento da sua conta. Contas com informação falsa são removidas.',
      ],
    },
    {
      heading: '2. Encontros seguros',
      bullets: [
        'Marque sempre em local público e movimentado.',
        'Compartilhe o local e o horário com alguém de confiança.',
        'Vá embora se algo parecer errado. Em perigo, ligue 190.',
      ],
    },
    {
      heading: '3. O que não é permitido',
      bullets: [
        'Assédio, ameaça, violência ou discriminação de qualquer tipo.',
        'Pedir telefone, endereço, fotos íntimas ou dinheiro.',
        'Propaganda, spam ou perfis falsos.',
        'Usar o Corra Junto para encontros que não sejam de corrida ou caminhada.',
      ],
    },
    {
      heading: '4. Denúncias e moderação',
      paragraphs: [
        'Toda denúncia é revisada por uma pessoa da equipe em até 24 horas. Denúncias graves (assédio, violência ou suspeita de menor de idade) suspendem o perfil denunciado na hora, até a revisão. Ninguém é suspenso só pela quantidade de denúncias.',
        'Quem for suspenso ou banido vê o status nas configurações do Corra Junto e pode pedir revisão. Banimento vale para o número de telefone verificado.',
      ],
    },
    {
      heading: '5. Bloqueio',
      paragraphs: ['Ao bloquear alguém, vocês deixam de ver os perfis, eventos e mensagens um do outro. A pessoa não é avisada.'],
    },
  ],
};

export const corraTermsSection: LegalSection = {
  heading: 'Corra Junto',
  paragraphs: [
    'O Corra Junto é um recurso opcional para combinar corridas com outras pessoas. Ao ativá-lo, você aceita a Política de conduta do Corra Junto. O Paceless não organiza nem supervisiona os encontros e não responde pela conduta de outros usuários, mas modera denúncias e pode suspender ou banir perfis que violem a política. [Advogado: revisar responsabilidade e limites.]',
  ],
};

export const corraPrivacySection: LegalSection = {
  heading: 'Corra Junto',
  paragraphs: [
    'Se você ativar o Corra Junto, pedimos um consentimento separado. Outras pessoas veem só seu primeiro nome, a foto (se você permitir), a fase do plano, a cidade e os selos do Corra Junto. Nunca mostramos sobrenome, e-mail, telefone ou localização.',
    'Não guardamos sua localização: a região é a cidade que você escolhe. Do telefone verificado guardamos apenas um código irreversível (hash), usado para impedir a volta de quem foi banido.',
    'Mensagens são apagadas 90 dias após o evento ou o último contato. Dados de viagem são apagados no dia seguinte à data final. Denúncias guardam as últimas mensagens da conversa para a revisão.',
    'Você pode pausar o perfil ou apagar todos os dados do Corra Junto a qualquer momento nas configurações. [Advogado: revisar base legal e prazos.]',
  ],
};
