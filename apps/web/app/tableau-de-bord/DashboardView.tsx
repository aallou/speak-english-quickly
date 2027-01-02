'use client';

import { ApiError } from '@speakloop/api-client';
import type { Dashboard } from '@speakloop/core';
import { t, type MessageKey } from '@speakloop/i18n';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { useLocale } from '../lib/locale';

/** Tableau de bord (F-40, F-41) : reprise, streak, objectif du jour, niveaux. */
export function DashboardView() {
  const locale = useLocale();
  const router = useRouter();
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserApi.dashboard().then(setD, (err) => {
      if (err instanceof ApiError && err.status === 401) router.replace('/connexion');
      else setError(errorMessage(err, locale));
    });
  }, [router]);

  if (error) return <p className="error">{error}</p>;
  if (!d) return <p className="muted">…</p>;

  const goalPct = Math.min(100, (d.today.minutes / d.today.goal) * 100);
  return (
    <div className="stack">
      <h1>{d.name ? t(locale, 'dash.hello', { name: d.name }) : t(locale, 'dash.helloAnon')}</h1>

      <div className="dash-grid">
        <div className="stack dash-main">
          {d.continue && (
            <Link
              href={`/unites/${d.continue.slug}`}
              className="card continue plain"
              data-testid="continue"
            >
              <span className="muted small">
                {d.continue.level} · {t(locale, 'catalog.module', { number: d.continue.module })} ·{' '}
                {d.continue.kind === 'review'
                  ? t(locale, 'catalog.review')
                  : t(locale, 'catalog.unit', { number: d.continue.number })}
              </span>
              <b lang="en" className="continue-title">
                {d.continue.title}
              </b>
              {d.continue.started && d.continue.nextStep && (
                <span className="muted small">
                  {t(locale, 'dash.nextStep', {
                    step: t(locale, `unit.step.${d.continue.nextStep}` as MessageKey),
                  })}
                </span>
              )}
              <span className="button primary">
                {t(locale, d.continue.started ? 'dash.continue' : 'dash.start')} →
              </span>
            </Link>
          )}
          {d.levels.length > 0 && (
            <section className="stack">
              <h2>{t(locale, 'dash.levels')}</h2>
              {d.levels.map((l) => (
                <Link
                  key={l.code}
                  href={`/niveaux/${encodeURIComponent(l.code)}`}
                  className="card plain stack tight"
                >
                  <div className="row between">
                    <b>
                      {l.code} · {t(locale, `level.name.${l.code}` as MessageKey)}
                    </b>
                    {l.recommended && (
                      <span className="pill">{t(locale, 'catalog.recommended')}</span>
                    )}
                  </div>
                  <div className="progress" aria-hidden="true">
                    <div style={{ width: `${(l.completed / l.available) * 100}%` }} />
                  </div>
                  <span className="muted small">
                    {t(locale, 'dash.unitsDone', { done: l.completed, total: l.available })}
                  </span>
                </Link>
              ))}
            </section>
          )}
        </div>
        <aside className="stack dash-side">
          <section className="card stack" data-testid="streak">
            <div className="row between">
              <span className="streak">
                🔥 <b>{d.streak}</b>
              </span>
              <span className="muted small">
                {d.streak > 0
                  ? t(locale, 'dash.streak', { count: d.streak })
                  : t(locale, 'dash.streakZero')}
              </span>
            </div>
            <div className="week" aria-label={t(locale, 'dash.week')}>
              {d.week.map((w) => (
                <div
                  key={w.day}
                  className={`day ${w.active ? 'on' : ''} ${w.day === d.today.day ? 'today' : ''}`}
                >
                  <span>
                    {new Date(`${w.day}T12:00:00Z`).toLocaleDateString(locale, {
                      weekday: 'narrow',
                      timeZone: 'UTC',
                    })}
                  </span>
                </div>
              ))}
            </div>
            <span className="small">
              {d.today.goalMet
                ? t(locale, 'dash.goalMet')
                : t(locale, 'dash.goal', { minutes: d.today.minutes, goal: d.today.goal })}
            </span>
            <div className="progress" aria-hidden="true">
              <div style={{ width: `${goalPct}%` }} />
            </div>
          </section>
          {!d.placementLevel && <Link href="/positionnement">{t(locale, 'dash.takeTest')}</Link>}
          <p className="muted small">
            {t(locale, 'dash.stats', { units: d.unitsCompleted, words: d.wordsMastered })}
          </p>
        </aside>
      </div>
      <div className="row">
        <Link href="/niveaux">{t(locale, 'dash.allLevels')}</Link>
        <Link href="/compte">{t(locale, 'nav.account')}</Link>
      </div>
    </div>
  );
}
