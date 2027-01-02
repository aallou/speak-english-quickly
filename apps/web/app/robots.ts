import type { MetadataRoute } from 'next';
import { SITE_URL } from './_site/routes';

/** Espaces privés et pages sans intérêt pour les moteurs de recherche exclus. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin',
        '/compte',
        '/tableau-de-bord',
        '/connexion',
        '/activer',
        '/bienvenue',
        '/positionnement',
        '/unites/*/fiche',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
