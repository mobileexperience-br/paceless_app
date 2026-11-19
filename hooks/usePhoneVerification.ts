import { useCallback, useState } from 'react';
import { verifyPhone } from '@/lib/corraApi';
import { normalizePhoneInput } from '@/lib/corraPhone';
import { supabase } from '@/lib/supabase';
import { messageOf } from '@/hooks/useCorraLoad';

export type PhoneStep = 'phone' | 'code' | 'done';

export interface UsePhoneVerification {
  step: PhoneStep;
  busy: boolean;
  error: string | null;
  sendCode: (phone: string) => Promise<void>;
  confirm: (code: string) => Promise<boolean>;
}

const sendFailed = 'Não foi possível enviar o código. Confira o número.';
const codeFailed = 'Código inválido ou expirado.';

export function usePhoneVerification(): UsePhoneVerification {
  const [step, setStep] = useState<PhoneStep>('phone');
  const [phone, setPhone] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = useCallback(async (raw: string): Promise<void> => {
    const normalized = normalizePhoneInput(raw);
    if (!supabase || !normalized) {
      setError(sendFailed);
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ phone: normalized });
    setBusy(false);
    if (updateError) {
      setError(sendFailed);
      return;
    }
    setPhone(normalized);
    setError(null);
    setStep('code');
  }, []);

  const confirm = useCallback(
    async (code: string): Promise<boolean> => {
      if (!supabase) return false;
      setBusy(true);
      try {
        const { error: otpError } = await supabase.auth.verifyOtp({ phone, token: code.trim(), type: 'phone_change' });
        if (otpError) {
          setError(codeFailed);
          return false;
        }
        await verifyPhone();
        setError(null);
        setStep('done');
        return true;
      } catch (caught) {
        setError(messageOf(caught));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [phone],
  );

  return { step, busy, error, sendCode, confirm };
}
