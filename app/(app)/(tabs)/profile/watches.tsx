import type { ReactElement } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function WatchesRedirect(): ReactElement {
  const { provider, status, reason } = useLocalSearchParams<{ provider?: string; status?: string; reason?: string }>();
  return <Redirect href={{ pathname: '/profile/devices', params: { provider, status, reason } }} />;
}
