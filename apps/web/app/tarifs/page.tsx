import { pageMetadata } from '../_site/metadata';
import { ProsePage } from '../_site/ProsePage';
import { TEXTS } from '../_site/texts';

const prose = TEXTS.pricing.fr;
export const metadata = pageMetadata('pricing', 'fr', prose.title, prose.description);

export default function TarifsPage() {
  return <ProsePage locale="fr" page="pricing" prose={prose} />;
}
