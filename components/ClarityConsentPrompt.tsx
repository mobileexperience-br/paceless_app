import { useEffect, useRef, type ReactElement } from 'react';
import { usePathname } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useClarityConsent } from '@/hooks/useClarityConsent';
import { useDialog } from '@/hooks/useDialog';
import { useSession } from '@/hooks/useSession';
import { useTheme } from '@/hooks/useTheme';
import { shouldPrompt } from '@/lib/clarityConsent';
import { sizes } from '@/theme';

const PROMPT_DELAY_MS = 3000;

const firstAsk = {
  title: 'Ajude a melhorar o Paceless',
  message:
    'Podemos registrar, de forma anônima, como você navega pelo app (toques e telas visitadas) usando o Microsoft Clarity. Isso nos mostra onde o app confunde ou trava para corrigirmos mais rápido. Senhas, dados de saúde, localização e dados da conta ficam ocultos. Você pode mudar isso quando quiser em Perfil > Privacidade.',
  confirmLabel: 'Permitir',
  cancelLabel: 'Agora não',
};

const reAsk = {
  title: 'Podemos contar com sua ajuda?',
  message:
    'Da última vez você preferiu não compartilhar. Os registros de uso anônimos são a forma mais direta de descobrirmos o que melhorar no Paceless. Nada de senhas, saúde, localização ou dados da conta. Você decide e pode mudar em Perfil > Privacidade.',
  confirmLabel: 'Permitir',
  cancelLabel: 'Não, obrigado',
};

export function ClarityConsentPrompt(): ReactElement | null {
  const { consent, loaded, accept, decline } = useClarityConsent();
  const { user } = useSession();
  const { confirm } = useDialog();
  const { colors } = useTheme();
  const pathname = usePathname();
  const askedRef = useRef(false);
  const signedIn = user !== null;

  useEffect(() => {
    if (!loaded || !signedIn || pathname !== '/' || askedRef.current) return;
    if (!shouldPrompt(consent, Date.now())) return;
    const copy = consent.status === 'declined' ? reAsk : firstAsk;
    const timer = setTimeout(() => {
      askedRef.current = true;
      void confirm({
        ...copy,
        icon: <ShieldCheck size={sizes.iconMd} color={colors.primary} strokeWidth={sizes.iconStroke} />,
      })
        .then((accepted) => (accepted ? accept() : decline()))
        .catch(() => undefined);
    }, PROMPT_DELAY_MS);
    return (): void => {
      clearTimeout(timer);
    };
  }, [loaded, signedIn, pathname, consent, confirm, accept, decline, colors.primary]);

  return null;
}
