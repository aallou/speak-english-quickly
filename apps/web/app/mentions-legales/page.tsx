import { pageMetadata } from '../_site/metadata';
import { ProsePage } from '../_site/ProsePage';
import { TEXTS } from '../_site/texts';

const prose = TEXTS.legal.fr;
export const metadata = pageMetadata('legal', 'fr', prose.title, prose.description);

export default function MentionsLegalesPage() {
  return <ProsePage locale="fr" page="legal" prose={prose} />;
}
