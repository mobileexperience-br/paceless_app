import { privacyDataSections } from './privacyData';
import { privacyRightsSections } from './privacyRights';
import { corraPrivacySection } from './corraJunto';
import type { LegalContent } from './types';
import { corraJuntoEnabled } from '@/lib/featureFlags';

export const privacy: LegalContent = {
  title: 'Política de privacidade',
  updatedAt: '[DATA]',
  sections: [...privacyDataSections, ...(corraJuntoEnabled ? [corraPrivacySection] : []), ...privacyRightsSections],
};
