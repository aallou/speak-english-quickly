import { pageMetadata } from '../_site/metadata';
import { ProsePage } from '../_site/ProsePage';
import { TEXTS } from '../_site/texts';

const prose = TEXTS.privacy.fr;
export const metadata = pageMetadata('privacy', 'fr', prose.title, prose.description);

export default function ConfidentialitePage() {
  return <ProsePage locale="fr" page="privacy" prose={prose} />;
}
