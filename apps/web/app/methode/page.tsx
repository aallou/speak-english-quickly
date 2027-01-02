import { pageMetadata } from '../_site/metadata';
import { ProsePage } from '../_site/ProsePage';
import { TEXTS } from '../_site/texts';

const prose = TEXTS.method.fr;
export const metadata = pageMetadata('method', 'fr', prose.title, prose.description);

export default function MethodePage() {
  return <ProsePage locale="fr" page="method" prose={prose} />;
}
