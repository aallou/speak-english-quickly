'use client';

import { ApiError } from '@speakloop/api-client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { browserApi } from '../lib/api';

const NAV = [
  { href: '/admin', label: 'Contenu', icon: '▤' },
  { href: '/admin/test', label: 'Test de positionnement', icon: '✎' },
  { href: '/admin/codes', label: 'Codes', icon: '⌗' },
  { href: '/admin/utilisateurs', label: 'Utilisateurs', icon: '◉' },
  { href: '/admin/parametres', label: 'Paramètres', icon: '⚙' },
];

/** Back-office : réservé aux comptes admin (vérifié par l'API à chaque requête). */
export function AdminGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [state, setState] = useState<'loading' | 'ok' | 'forbidden'>('loading');
  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);

  // Le menu mobile se referme à chaque changement de page.
  useEffect(() => setOpen(false), [path]);

  async function logout() {
    await browserApi.logout().catch(() => undefined);
    router.push('/');
  }

  useEffect(() => {
    browserApi.admin.me().then(
      (me) => {
        setEmail(me.email);
        setState('ok');
      },
      (err) => {
        if (err instanceof ApiError && err.status === 401)
          router.replace(`/connexion?suite=${encodeURIComponent(path)}`);
        else setState('forbidden');
      },
    );
  }, [router, path]);

  if (state === 'loading') return <p className="container muted">…</p>;
  if (state === 'forbidden')
    return (
      <main className="container narrow stack">
        <h1>Accès réservé</h1>
        <p className="muted">Cette partie est réservée à l’équipe SpeakLoop.</p>
        <Link href="/">Retour à l’accueil</Link>
      </main>
    );
  return (
    <div className="admin app-shell">
      <aside className={`app-side ${open ? 'open' : ''}`}>
        <div className="app-side-top">
          <Link href="/admin" className="site-logo">
            SpeakLoop
          </Link>
          <button
            type="button"
            className="app-menu-toggle"
            aria-expanded={open}
            aria-controls="admin-nav"
            onClick={() => setOpen(!open)}
          >
            {open ? '✕ Fermer le menu' : '☰ Menu'}
          </button>
        </div>
        <nav id="admin-nav" aria-label="Menu du back-office" className="app-nav">
          <div className="app-user">
            <span aria-hidden="true" className="site-avatar">
              {email.charAt(0).toUpperCase()}
            </span>
            <span className="app-user-name">
              Back-office
              <span className="app-sub">{email}</span>
            </span>
          </div>
          <ul>
            {NAV.map((n) => {
              const active =
                n.href === '/admin'
                  ? path === n.href ||
                    path.startsWith('/admin/unites') ||
                    path.startsWith('/admin/nouvelle-unite')
                  : path.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link href={n.href} aria-current={active ? 'page' : undefined}>
                    <span aria-hidden="true" className="app-icon">
                      {n.icon}
                    </span>
                    <span>{n.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="app-nav-bottom">
            <Link href="/tableau-de-bord" className="app-back">
              ← Retour à l’application
            </Link>
            <button type="button" className="link" onClick={logout}>
              Se déconnecter
            </button>
          </div>
        </nav>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
