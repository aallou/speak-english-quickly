import { pageMetadata } from '../../_site/metadata';
import { ProsePage } from '../../_site/ProsePage';
import { TEXTS } from '../../_site/texts';

const prose = TEXTS.legal.en;
export const metadata = pageMetadata('legal', 'en', prose.title, prose.description);

export default function EnLegalNoticePage() {
  return <ProsePage locale="en" page="legal" prose={prose} />;
}
