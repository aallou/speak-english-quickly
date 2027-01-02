import { pageMetadata } from '../../_site/metadata';
import { ProsePage } from '../../_site/ProsePage';
import { TEXTS } from '../../_site/texts';

const prose = TEXTS.terms.en;
export const metadata = pageMetadata('terms', 'en', prose.title, prose.description);

export default function EnTermsPage() {
  return <ProsePage locale="en" page="terms" prose={prose} />;
}
