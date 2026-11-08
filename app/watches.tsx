import type { ReactElement } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function WatchesReturnScreen(): ReactElement {
  const { provider, status, reason } = useLocalSearchParams<{ provider?: string; status?: string; reason?: string }>();
  return <Redirect href={{ pathname: '/profile/watches', params: { provider, status, reason } }} />;
}
