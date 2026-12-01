import { useEffect, useRef, type ReactElement } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useSession } from '@/hooks/useSession';
import { skipNextProfileRootReset } from '@/lib/profileTabReset';

WebBrowser.maybeCompleteAuthSession();

export default function WatchesReturnScreen(): ReactElement | null {
  const router = useRouter();
  const { session, loading } = useSession();
  const { provider, status, reason } = useLocalSearchParams<{ provider?: string; status?: string; reason?: string }>();
  const signedIn = !loading && session !== null;
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const key = `${provider ?? ''}|${status ?? ''}|${reason ?? ''}`;
    if (!signedIn || handled.current === key) return;
    handled.current = key;
    skipNextProfileRootReset();
    router.dismissTo({ pathname: '/profile/devices', params: { provider, status, reason } });
  }, [signedIn, router, provider, status, reason]);

  if (loading || signedIn) return null;
  return <Redirect href="/login" />;
}
