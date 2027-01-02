'use client';

import { ApiError } from '@speakloop/api-client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { browserApi } from '../lib/api';

const NAV = [
  { href: '/admin', label: 'Contenu' },
  { href: '/admin/test', label: 'Test de positionnement' },
  { href: '/admin/codes', label: 'Codes' },
  { href: '/admin/utilisateurs', label: 'Utilisateurs' },
  { href: '/admin/parametres', label: 'Paramètres' },
];

/** Back-office : réservé aux comptes admin (vérifié par l'API à chaque requête). */
export function AdminGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [state, setState] = useState<'loading' | 'ok' | 'forbidden'>('loading');
  const [email, setEmail] = useState('');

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
    <div className="admin">
      <header className="admin-bar">
        <b>SpeakLoop · back-office</b>
        <nav>
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={
                (
                  n.href === '/admin'
                    ? path === n.href || path.startsWith('/admin/unites')
                    : path.startsWith(n.href)
                )
                  ? 'page'
                  : undefined
              }
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <span className="small">{email}</span>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  );
}
