'use client';

import { ApiError } from '@speakloop/api-client';
import type { EntitlementInfo } from '@speakloop/core';
import { t } from '@speakloop/i18n';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { useLocale } from '../lib/locale';

/** Saisie d'un code d'activation (F-51) : vérification, puis accès immédiat au niveau. */
export function ActivateForm({ level }: { level: string | null }) {
  const locale = useLocale();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<EntitlementInfo | null>(null);

  useEffect(() => {
    browserApi.me().catch((err) => {
      if (err instanceof ApiError && err.status === 401) {
        const back = `/activer${level ? `?niveau=${encodeURIComponent(level)}` : ''}`;
        router.replace(`/connexion?suite=${encodeURIComponent(back)}`);
      }
    });
  }, [router, level]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await browserApi.redeemCode(code);
      setDone(res.entitlement);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? t(locale, 'activate.tooMany')
          : errorMessage(err, locale),
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className="card stack" data-testid="activated">
        <h1>🎉 {t(locale, 'activate.success', { levels: done.levels.join(' + ') })}</h1>
        <p className="muted">
          {done.expiresAt
            ? t(locale, 'activate.until', {
                date: new Date(done.expiresAt).toLocaleDateString(locale),
              })
            : t(locale, 'activate.forever')}
        </p>
        {done.levels.map((l) => (
          <Link key={l} className="button primary" href={`/niveaux/${encodeURIComponent(l)}`}>
            {t(locale, 'activate.open', { level: l })} →
          </Link>
        ))}
      </section>
    );
  }

  return (
    <section className="card stack">
      <h1>{t(locale, 'activate.title')}</h1>
      <p className="muted">{t(locale, 'activate.intro')}</p>
      <form className="stack" onSubmit={submit}>
        <label htmlFor="code">{t(locale, 'activate.label')}</label>
        <input
          id="code"
          className="code-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="SPKL-B1-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
        />
        {error && <p className="error">{error}</p>}
        <button className="button primary" disabled={busy || code.trim().length < 6}>
          {t(locale, 'activate.submit')}
        </button>
      </form>
    </section>
  );
}
