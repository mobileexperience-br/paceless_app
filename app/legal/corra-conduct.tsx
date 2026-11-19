import type { ReactElement } from 'react';
import { LegalDocument } from '@/components/LegalDocument';
import { corraConduct } from '@/content/legal/corraJunto';

export default function CorraConductScreen(): ReactElement {
  return <LegalDocument content={corraConduct} />;
}
