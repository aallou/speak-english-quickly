import { createApiClient } from '@speakloop/api-client';
import type { LevelCard } from '@speakloop/core';
import { t } from '@speakloop/i18n';
import Link from 'next/link';

// Page rendue à chaque requête : elle interroge l'API en direct.
export const dynamic = 'force-dynamic';

const api = createApiClient(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000');

async function loadStatus(): Promise<{ ok: boolean; levels: LevelCard[] }> {
  try {
    const [, levels] = await Promise.all([api.health(), api.levels()]);
    return { ok: true, levels };
  } catch {
    return { ok: false, levels: [] };
  }
}

export default async function HomePage() {
  const locale = 'fr';
  const { ok, levels } = await loadStatus();

  return (
    <main className="container">
      <h1>{t(locale, 'app.name')}</h1>
      <p className="muted">{t(locale, 'home.tagline')}</p>
      <div className="row">
        <Link className="button primary" href="/niveaux">
          {t(locale, 'nav.levels')}
        </Link>
        <Link className="button secondary" href="/connexion">
          {t(locale, 'nav.login')}
        </Link>
        <Link className="button secondary" href="/tableau-de-bord">
          {t(locale, 'nav.dashboard')}
        </Link>
      </div>
      <section className="card" aria-live="polite">
        {t(locale, 'home.apiStatus')} :{' '}
        <span className={`badge ${ok ? 'ok' : 'down'}`}>
          {t(locale, ok ? 'home.apiOk' : 'home.apiDown')}
        </span>
      </section>
      {levels.length > 0 && (
        <section>
          <h2>{t(locale, 'home.levels')}</h2>
          <ul className="levels">
            {levels.map((level) => (
              <li key={level.code}>
                <Link href={`/niveaux/${encodeURIComponent(level.code)}`}>
                  <b>{level.code}</b>
                </Link>
                <span className="muted">
                  {t(locale, 'level.units', { count: level.unitsAvailable })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
