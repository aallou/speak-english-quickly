import { pageMetadata } from '../../_site/metadata';
import { ProsePage } from '../../_site/ProsePage';
import { TEXTS } from '../../_site/texts';

const prose = TEXTS.method.en;
export const metadata = pageMetadata('method', 'en', prose.title, prose.description);

export default function EnMethodPage() {
  return <ProsePage locale="en" page="method" prose={prose} />;
}
