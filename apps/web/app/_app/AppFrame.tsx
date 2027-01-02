'use client';

import type { Dashboard, User } from '@speakloop/core';
import type { Locale } from '@speakloop/i18n';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { SiteHeader } from '../_site/SiteHeader';
import { browserApi } from '../lib/api';
import { rememberLocale, useLocale } from '../lib/locale';

const L = {
  fr: {
    menu: 'Menu',
    close: 'Fermer le menu',
    nav: 'Menu de l’application',
    dashboard: 'Mon parcours',
    resume: 'Reprendre',
    myLevel: 'Mon niveau',
    levels: 'Tous les niveaux',
    placement: 'Test de positionnement',
    activate: 'Activer un code',
    account: 'Mon compte',
    admin: 'Back-office',
    logout: 'Se déconnecter',
    switch: 'English',
  },
  en: {
    menu: 'Menu',
    close: 'Close menu',
    nav: 'App menu',
    dashboard: 'My progress',
    resume: 'Resume',
    myLevel: 'My level',
    levels: 'All levels',
    placement: 'Placement test',
    activate: 'Activate a code',
    account: 'My account',
    admin: 'Back office',
    logout: 'Sign out',
    switch: 'Français',
  },
} as const;

type Session = { user: User; dashboard: Dashboard | null; admin: boolean };

/**
 * Cadre des pages de l'application. Connecté : menu latéral à gauche (en haut, repliable, sur
 * mobile). Visiteur : l'en-tête du site public.
 */
export function AppFrame({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    browserApi.me().then(
      async (user) => {
        const [dashboard, admin] = await Promise.all([
          browserApi.dashboard().catch(() => null),
          browserApi.admin.me().then(
            () => true,
            () => false,
          ),
        ]);
        setSession({ user, dashboard, admin });
      },
      () => setSession(null),
    );
  }, [pathname]);

  // Le menu mobile se referme à chaque changement de page.
  useEffect(() => setOpen(false), [pathname]);

  if (session === undefined) return <div className="app-loading">{children}</div>;
  if (session === null)
    return (
      <>
        <SiteHeader />
        {children}
        {footer}
      </>
    );

  const l = L[locale];
  const other: Locale = locale === 'fr' ? 'en' : 'fr';
  // Niveau actuel : celui de l'unité en cours, sinon du test, sinon le dernier niveau travaillé.
  const level =
    session.dashboard?.continue?.level ??
    session.user.placementLevel ??
    session.dashboard?.levels.find((lv) => lv.completed > 0)?.code;
  const resume = session.dashboard?.continue;
  const items: { href: string; label: string; icon: string; sub?: string }[] = [
    { href: '/tableau-de-bord', label: l.dashboard, icon: '◎' },
    ...(resume
      ? [{ href: `/unites/${resume.slug}`, label: l.resume, icon: '▶', sub: resume.title }]
      : []),
    ...(level
      ? [
          {
            href: `/niveaux/${encodeURIComponent(level)}`,
            label: `${l.myLevel} · ${level}`,
            icon: '★',
          },
        ]
      : []),
    { href: '/niveaux', label: l.levels, icon: '▤' },
    { href: '/positionnement', label: l.placement, icon: '✎' },
    { href: '/activer', label: l.activate, icon: '⌗' },
    { href: '/compte', label: l.account, icon: '◉' },
    ...(session.admin ? [{ href: '/admin', label: l.admin, icon: '⚙' }] : []),
  ];

  async function logout() {
    await browserApi.logout().catch(() => undefined);
    router.push('/');
    router.refresh();
  }

  const who = session.user.name || session.user.email;
  return (
    <div className="app-shell">
      <aside className={`app-side ${open ? 'open' : ''}`}>
        <div className="app-side-top">
          <Link href="/tableau-de-bord" className="site-logo">
            SpeakLoop
          </Link>
          <button
            type="button"
            className="app-menu-toggle"
            aria-expanded={open}
            aria-controls="app-nav"
            onClick={() => setOpen(!open)}
          >
            {open ? `✕ ${l.close}` : `☰ ${l.menu}`}
          </button>
        </div>
        <nav id="app-nav" aria-label={l.nav} className="app-nav">
          <div className="app-user">
            <span aria-hidden="true" className="site-avatar">
              {who.charAt(0).toUpperCase()}
            </span>
            <span className="app-user-name">{who}</span>
          </div>
          <ul>
            {items.map((it) => {
              const active =
                pathname === it.href ||
                (it.href !== '/niveaux' &&
                  it.href.length > 1 &&
                  pathname.startsWith(it.href + '/'));
              return (
                <li key={it.href + it.label}>
                  <Link href={it.href} aria-current={active ? 'page' : undefined}>
                    <span aria-hidden="true" className="app-icon">
                      {it.icon}
                    </span>
                    <span>
                      {it.label}
                      {it.sub && (
                        <span className="app-sub" lang="en">
                          {it.sub}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="app-nav-bottom">
            <button
              type="button"
              className="link"
              lang={other}
              onClick={() => {
                rememberLocale(other);
                window.location.reload();
              }}
            >
              {l.switch}
            </button>
            <button type="button" className="link" onClick={logout}>
              {l.logout}
            </button>
          </div>
        </nav>
      </aside>
      <div className="app-content">
        {children}
        {footer}
      </div>
    </div>
  );
}
