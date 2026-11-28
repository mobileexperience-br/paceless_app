import type { ReactElement } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useSession } from '@/hooks/useSession';

export default function WatchesReturnScreen(): ReactElement | null {
  const { session, loading } = useSession();
  const { provider, status, reason } = useLocalSearchParams<{ provider?: string; status?: string; reason?: string }>();
  if (loading) return null;
  if (!session) return <Redirect href="/login" />;
  return <Redirect href={{ pathname: '/profile/watches', params: { provider, status, reason } }} />;
}
