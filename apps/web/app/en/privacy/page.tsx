import { pageMetadata } from '../../_site/metadata';
import { ProsePage } from '../../_site/ProsePage';
import { TEXTS } from '../../_site/texts';

const prose = TEXTS.privacy.en;
export const metadata = pageMetadata('privacy', 'en', prose.title, prose.description);

export default function EnPrivacyPage() {
  return <ProsePage locale="en" page="privacy" prose={prose} />;
}
