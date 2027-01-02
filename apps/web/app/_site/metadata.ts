import type { Locale } from '@speakloop/i18n';
import type { Metadata } from 'next';
import { PAGES, SITE_URL, type PageId } from './routes';

/**
 * Métadonnées d'une page publique : titre, description, adresse canonique et ses
 * équivalents dans l'autre langue (hreflang), pour le référencement.
 */
export function pageMetadata(
  id: PageId,
  locale: Locale,
  title: string,
  description: string,
): Metadata {
  const path = PAGES[id][locale];
  return {
    title: id === 'home' ? { absolute: title } : title,
    description,
    alternates: {
      canonical: path,
      languages: { fr: PAGES[id].fr, en: PAGES[id].en, 'x-default': PAGES[id].fr },
    },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${path}`,
      siteName: 'SpeakLoop',
      locale: locale === 'fr' ? 'fr_FR' : 'en_GB',
      type: 'website',
    },
  };
}
