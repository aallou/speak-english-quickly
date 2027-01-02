'use client';

import type { LevelCard } from '@speakloop/core';
import { t, type MessageKey } from '@speakloop/i18n';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { useLocale } from '../lib/locale';

/** Page Niveaux (F-10) : visible sans compte. */
export function LevelList() {
  const locale = useLocale();
  const [levels, setLevels] = useState<LevelCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserApi.levels().then(setLevels, (err) => setError(errorMessage(err, locale)));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!levels)
    // Squelette à la taille des cartes : évite que la page « saute » à l'arrivée des niveaux.
    return (
      <div className="stack" aria-busy="true">
        <h1>{t(locale, 'catalog.title')}</h1>
        <p className="muted">{t(locale, 'catalog.intro')}</p>
        <ul className="level-grid" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="card level-card skeleton" />
          ))}
        </ul>
      </div>
    );

  const hasRecommendation = levels.some((l) => l.recommended);
  return (
    <div className="stack">
      <h1>{t(locale, 'catalog.title')}</h1>
      <p className="muted">{t(locale, 'catalog.intro')}</p>
      {!hasRecommendation && (
        <Link href="/positionnement">{t(locale, 'catalog.placementCta')}</Link>
      )}
      <ul className="level-grid">
        {levels.map((l) => {
          const open = l.unitsAvailable > 0;
          const body = (
            <>
              <div className="row between">
                <span className="level-code">{l.code}</span>
                {l.recommended && <span className="pill">{t(locale, 'catalog.recommended')}</span>}
              </div>
              <b>{t(locale, `level.name.${l.code}` as MessageKey)}</b>
              {open ? (
                <>
                  <span className="muted small">
                    {t(locale, 'catalog.modulesAvailable', {
                      available: l.modulesAvailable,
                      planned: l.modulesPlanned,
                    })}
                  </span>
                  <div className="progress" aria-hidden="true">
                    <div style={{ width: `${(l.completedUnits / l.unitsAvailable) * 100}%` }} />
                  </div>
                  <span className="muted small">
                    {t(locale, 'catalog.progress', {
                      done: l.completedUnits,
                      total: l.unitsAvailable,
                    })}
                  </span>
                  <span className={`chip ${l.hasAccess ? 'chip-ok' : 'chip-free'}`}>
                    {t(locale, l.hasAccess ? 'catalog.unlocked' : 'catalog.freeUnits')}
                  </span>
                </>
              ) : (
                <span className="chip chip-soon">{t(locale, 'catalog.comingSoon')}</span>
              )}
            </>
          );
          return (
            <li
              key={l.code}
              className={`card level-card ${l.recommended ? 'recommended' : ''} ${
                !open ? 'level-soon' : l.hasAccess ? 'level-unlocked' : 'level-free'
              } ${l.hasAccess ? '' : 'level-locked'}`}
              data-testid={l.hasAccess ? undefined : 'level-locked'}
            >
              {open ? (
                <Link href={`/niveaux/${encodeURIComponent(l.code)}`} className="stack plain">
                  {body}
                </Link>
              ) : (
                <div className="stack disabled">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
