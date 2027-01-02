import type { MetadataRoute } from 'next';
import { PAGES, SITE_URL } from './_site/routes';

/** Plan du site pour les moteurs de recherche : pages publiques dans les deux langues. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = Object.values(PAGES).flatMap((p) =>
    (['fr', 'en'] as const).map((locale) => ({
      url: `${SITE_URL}${p[locale]}`,
      alternates: { languages: { fr: `${SITE_URL}${p.fr}`, en: `${SITE_URL}${p.en}` } },
      changeFrequency: 'monthly' as const,
      priority: p.fr === '/' ? 1 : 0.6,
    })),
  );
  return [...pages, { url: `${SITE_URL}/niveaux`, changeFrequency: 'weekly', priority: 0.8 }];
}
