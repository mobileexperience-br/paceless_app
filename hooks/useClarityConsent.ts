import { useContext } from 'react';
import { ClarityContext, type ClarityValue } from '@/providers/ClarityProvider';

export function useClarityConsent(): ClarityValue {
  const value = useContext(ClarityContext);
  if (!value) {
    throw new Error('useClarityConsent must be used within ClarityProvider');
  }
  return value;
}
