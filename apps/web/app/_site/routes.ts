import type { Locale } from '@speakloop/i18n';

/** Pages publiques et leur adresse dans chaque langue (FR à la racine, EN sous /en). */
export const PAGES = {
  home: { fr: '/', en: '/en' },
  method: { fr: '/methode', en: '/en/method' },
  pricing: { fr: '/tarifs', en: '/en/pricing' },
  legal: { fr: '/mentions-legales', en: '/en/legal-notice' },
  privacy: { fr: '/confidentialite', en: '/en/privacy' },
  terms: { fr: '/cgu', en: '/en/terms' },
} as const satisfies Record<string, Record<Locale, string>>;
export type PageId = keyof typeof PAGES;

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
