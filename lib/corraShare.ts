import { Linking, Share } from 'react-native';
import { buildShareText, type ShareableMeeting } from '@/lib/corraShareText';

export const EMERGENCY_NUMBER = '190';

export async function shareWithTrustedContact(meeting: ShareableMeeting): Promise<void> {
  await Share.share({ message: buildShareText(meeting) });
}

export async function callEmergency(): Promise<void> {
  await Linking.openURL(`tel:${EMERGENCY_NUMBER}`);
}
