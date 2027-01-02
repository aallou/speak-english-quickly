'use client';

import type { Accent } from '@speakloop/core';
import { t } from '@speakloop/i18n';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { browserApi, errorMessage } from '../../lib/api';
import { useLocale } from '../../lib/locale';

/** Choix de l'accent juste après la première connexion (F-21b, écran « 2 bis » des maquettes). */
export function AccentPicker() {
  const locale = useLocale();
  const router = useRouter();
  const [accent, setAccent] = useState<Accent>('us');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await browserApi.updateMe({ preferredAccent: accent });
      router.push('/positionnement');
    } catch (err) {
      setError(errorMessage(err, locale));
      setBusy(false);
    }
  }

  const options: { id: Accent; label: string; voice: string }[] = [
    { id: 'us', label: t(locale, 'accent.us'), voice: t(locale, 'accent.usSample') },
    { id: 'uk', label: t(locale, 'accent.uk'), voice: t(locale, 'accent.ukSample') },
  ];

  return (
    <section className="card stack">
      <h1>{t(locale, 'accent.title')}</h1>
      <div role="radiogroup" aria-label={t(locale, 'accent.preferred')} className="stack">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={accent === o.id}
            className={`choice ${accent === o.id ? 'selected' : ''}`}
            onClick={() => setAccent(o.id)}
          >
            <span className="tag">{o.id.toUpperCase()}</span>
            <span>
              <b>{o.label}</b>
              <br />
              <span className="muted small">{o.voice}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="muted small">{t(locale, 'accent.hint')}</p>
      <button type="button" className="primary" onClick={save} disabled={busy}>
        {t(locale, 'accent.continue')}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
