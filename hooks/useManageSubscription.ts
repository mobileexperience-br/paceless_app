import { useCallback } from 'react';
import Purchases from 'react-native-purchases';
import { useOpenLink } from './useOpenLink';
import { usePremium } from './usePremium';
import { SUBSCRIPTIONS_STORE_URL } from '@/lib/storeLinks';
import { ensurePurchases } from '@/lib/purchases';

interface ManageSubscription {
  isPremium: boolean;
  error: string | null;
  manage: () => Promise<void>;
}

async function resolveUrl(): Promise<string> {
  if (!ensurePurchases()) {
    return SUBSCRIPTIONS_STORE_URL;
  }
  try {
    const info = await Purchases.getCustomerInfo();
    return info.managementURL ?? SUBSCRIPTIONS_STORE_URL;
  } catch {
    return SUBSCRIPTIONS_STORE_URL;
  }
}

export function useManageSubscription(): ManageSubscription {
  const { isPremium } = usePremium();
  const { error, openUrl } = useOpenLink();

  const manage = useCallback(async (): Promise<void> => {
    await openUrl(await resolveUrl());
  }, [openUrl]);

  return { isPremium, error, manage };
}
