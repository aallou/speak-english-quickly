'use client';

import type { Locale } from '@speakloop/i18n';
import Link from 'next/link';
import type { User } from '@speakloop/core';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { browserApi } from '../lib/api';
import { rememberLocale, useLocale } from '../lib/locale';
import { PAGES, type PageId } from './routes';

const LABELS = {
  fr: {
    method: 'La méthode',
    levels: 'Niveaux',
    pricing: 'Tarifs',
    login: 'Se connecter',
    dashboard: 'Mon parcours',
    account: 'Mon compte',
    logout: 'Se déconnecter',
    connectedAs: 'Connecté :',
    switch: 'English',
    menu: 'Navigation principale',
  },
  en: {
    method: 'The method',
    levels: 'Levels',
    pricing: 'Pricing',
    login: 'Sign in',
    dashboard: 'My progress',
    account: 'My account',
    logout: 'Sign out',
    connectedAs: 'Signed in:',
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
  const router = useRouter();
  // undefined : session pas encore vérifiée (rien n'est affiché à la place du lien de connexion).
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    browserApi.me().then(setUser, () => setUser(null));
  }, []);

  async function logout() {
    await browserApi.logout().catch(() => undefined);
    setUser(null);
    router.push('/');
    router.refresh();
  }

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
        {user === null && <Link href="/connexion">{l.login}</Link>}
        {user && (
          <>
            <Link href="/tableau-de-bord">{l.dashboard}</Link>
            <Link href="/compte" className="site-user" title={user.email}>
              <span className="visually-hidden">{l.connectedAs} </span>
              <span aria-hidden="true" className="site-avatar">
                {(user.name || user.email).charAt(0).toUpperCase()}
              </span>
              {user.name || l.account}
            </Link>
            <button type="button" className="link site-logout" onClick={logout}>
              {l.logout}
            </button>
          </>
        )}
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
