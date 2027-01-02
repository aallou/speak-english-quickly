'use client';

import { ApiError } from '@speakloop/api-client';
import type { CatalogUnit, LevelDetail } from '@speakloop/core';
import { t, type MessageKey } from '@speakloop/i18n';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../../lib/api';
import { useLocale } from '../../lib/locale';

const ICONS: Record<CatalogUnit['status'], string> = {
  locked_access: '🔒',
  locked_order: '🔒',
  available: '○',
  in_progress: '…',
  completed: '✓',
};

/** Page d'un niveau (F-11) : modules et statut de chaque unité. */
export function LevelView({ code }: { code: string }) {
  const locale = useLocale();
  const [level, setLevel] = useState<LevelDetail | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserApi.level(code).then(setLevel, (err) => setError(errorMessage(err, locale)));
    browserApi.me().then(
      () => setSignedIn(true),
      (err) => {
        if (!(err instanceof ApiError && err.status === 401)) setSignedIn(false);
      },
    );
  }, [code]);

  if (error) return <p className="error">{error}</p>;
  if (!level) return <p className="muted">…</p>;

  const someLocked = level.modules.some((m) => m.units.some((u) => u.status === 'locked_access'));
  return (
    <div className="stack">
      <Link href="/niveaux">← {t(locale, 'catalog.back')}</Link>
      <div className="row between">
        <h1>
          {level.code} · {t(locale, `level.name.${level.code}` as MessageKey)}
        </h1>
        {level.recommended && <span className="pill">{t(locale, 'catalog.recommended')}</span>}
      </div>
      <p className="muted">
        {t(locale, 'catalog.progress', { done: level.completedUnits, total: level.unitsAvailable })}
        {level.unitOrder === 'sequential' && <> · {t(locale, 'catalog.orderSequential')}</>}
      </p>
      {!signedIn && <Link href="/connexion">{t(locale, 'catalog.signupCta')}</Link>}
      {signedIn && someLocked && !level.hasAccess && (
        <Link href={`/activer?niveau=${encodeURIComponent(level.code)}`}>
          {t(locale, 'catalog.unlockCta')}
        </Link>
      )}
      {level.modules.map((m) => {
        // Module non activé : aucune unité accessible sans code.
        const inactive = m.units.every((u) => u.status === 'locked_access');
        return (
          <section
            key={m.number}
            className={`card stack ${inactive ? 'module-locked' : ''}`}
            data-testid={inactive ? 'module-locked' : undefined}
          >
            <div className="row between">
              <div>
                <span className="muted small">
                  {t(locale, 'catalog.module', { number: m.number })}
                </span>
                <h2 className="module-title">{m.title}</h2>
              </div>
              {inactive && <span className="chip">🔒 {t(locale, 'catalog.moduleLocked')}</span>}
            </div>
            <ol className="units">
              {m.units.map((u) => {
                const next = u.slug === level.nextUnitSlug;
                const locked = u.status.startsWith('locked');
                return (
                  <li
                    key={u.slug}
                    className={`unit ${locked ? 'locked' : ''} ${next ? 'next' : ''}`}
                    data-status={u.status}
                  >
                    <span className={`unit-icon s-${u.status}`} aria-hidden="true">
                      {ICONS[u.status]}
                    </span>
                    <div className="grow">
                      <span className="muted small">
                        {u.kind === 'review'
                          ? t(locale, 'catalog.review')
                          : t(locale, 'catalog.unit', { number: u.number })}
                        {u.wordCount > 0 && (
                          <> · {t(locale, 'catalog.words', { count: u.wordCount })}</>
                        )}
                      </span>
                      {locked ? (
                        <b lang="en">{u.title}</b>
                      ) : (
                        <Link href={`/unites/${u.slug}`} className="unit-link" lang="en">
                          {u.title}
                        </Link>
                      )}
                      <span className="muted small">{u.themeFr}</span>
                    </div>
                    <div className="unit-side">
                      {next && <span className="pill">{t(locale, 'catalog.next')}</span>}
                      {!next && (
                        <span className="small muted">
                          {t(locale, `unitStatus.${u.status}` as MessageKey)}
                        </span>
                      )}
                      {u.isFree && !level.hasAccess && (
                        <span className="chip chip-ok">{t(locale, 'unitStatus.free')}</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
