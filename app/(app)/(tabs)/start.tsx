import type { ReactElement } from 'react';
import { Redirect } from 'expo-router';

export default function StartRoute(): ReactElement {
  return <Redirect href="/" />;
}
