'use client';

import type { Locale } from '@speakloop/i18n';
import Link from 'next/link';
import { useEffect } from 'react';
import { rememberLocale, useLocale } from '../lib/locale';
import { PAGES, type PageId } from './routes';

const LABELS = {
  fr: {
    method: 'La méthode',
    levels: 'Niveaux',
    pricing: 'Tarifs',
    login: 'Se connecter',
    switch: 'English',
    menu: 'Navigation principale',
  },
  en: {
    method: 'The method',
    levels: 'Levels',
    pricing: 'Pricing',
    login: 'Sign in',
    switch: 'Français',
    menu: 'Main navigation',
  },
} as const;

/**
 * En-tête du site public. `page` : la page affichée, pour que le lien de langue mène à la
 * même page dans l'autre langue (les pages de l'application gardent la même adresse).
 */
export function SiteHeader({ locale, page }: { locale?: Locale; page?: PageId }) {
  const uiLocale = useLocale();
  const lang = locale ?? uiLocale;
  const other: Locale = lang === 'fr' ? 'en' : 'fr';
  const l = LABELS[lang];

  // Une page /en visitée règle l'interface en anglais (et inversement), pour la suite du parcours.
  useEffect(() => {
    if (locale && locale !== uiLocale) rememberLocale(locale);
  }, [locale, uiLocale]);

  return (
    <header className="site-header">
      <Link href={PAGES.home[lang]} className="site-logo">
        SpeakLoop
      </Link>
      <nav aria-label={l.menu}>
        <Link href={PAGES.method[lang]}>{l.method}</Link>
        <Link href="/niveaux">{l.levels}</Link>
        <Link href={PAGES.pricing[lang]}>{l.pricing}</Link>
        <Link href="/connexion">{l.login}</Link>
        <a
          href={page ? PAGES[page][other] : '#'}
          hrefLang={other}
          lang={other}
          onClick={(e) => {
            rememberLocale(other);
            if (!page) {
              e.preventDefault();
              window.location.reload();
            }
          }}
        >
          {l.switch}
        </a>
      </nav>
    </header>
  );
}
