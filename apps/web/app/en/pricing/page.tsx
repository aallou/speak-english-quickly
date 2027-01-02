import { pageMetadata } from '../../_site/metadata';
import { ProsePage } from '../../_site/ProsePage';
import { TEXTS } from '../../_site/texts';

const prose = TEXTS.pricing.en;
export const metadata = pageMetadata('pricing', 'en', prose.title, prose.description);

export default function EnPricingPage() {
  return <ProsePage locale="en" page="pricing" prose={prose} />;
}
