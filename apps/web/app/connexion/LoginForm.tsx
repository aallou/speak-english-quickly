'use client';

import { t } from '@speakloop/i18n';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { clearGuest, guestProgressToMerge } from '../lib/guest';
import { rememberLocale, useLocale } from '../lib/locale';

/** Connexion en deux temps : email, puis code à 6 chiffres reçu par email (F-01). */
export function LoginForm({ next = null }: { next?: string | null }) {
  const locale = useLocale();
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await browserApi.requestCode(email, locale);
      setStep('code');
      setCode('');
    } catch (err) {
      setError(errorMessage(err, locale));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await browserApi.verifyCode({ email, code, locale });
      // Fuseau horaire de l'appareil, pour le jour local du streak (avant la fusion,
      // qui compte les étapes invitées pour aujourd'hui).
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (timeZone && timeZone !== res.user.timeZone) {
        await browserApi.updateMe({ timeZone }).catch(() => undefined);
      }
      // Progression faite en invité : fusionnée dans le compte, puis effacée du navigateur.
      const guest = guestProgressToMerge();
      if (guest) {
        await browserApi.mergeGuestProgress(guest).catch(() => undefined);
        clearGuest();
      }
      // La langue du profil devient celle de l'interface.
      rememberLocale(res.user.locale);
      if (!res.user.preferredAccent) router.push('/bienvenue/accent');
      else router.push(next ?? '/tableau-de-bord');
    } catch (err) {
      setError(errorMessage(err, locale));
      setBusy(false);
    }
  }

  return (
    <section className="card stack">
      <h1>{t(locale, 'login.title')}</h1>
      {step === 'email' ? (
        <form className="stack" onSubmit={sendCode}>
          <p className="muted">{t(locale, 'login.intro')}</p>
          <label htmlFor="email">{t(locale, 'login.email')}</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" className="primary" disabled={busy}>
            {t(locale, 'login.send')}
          </button>
        </form>
      ) : (
        <form className="stack" onSubmit={verify}>
          <p className="muted" role="status">
            {t(locale, 'login.codeSent', { email })}
          </p>
          <label htmlFor="code">{t(locale, 'login.code')}</label>
          <input
            id="code"
            className="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" className="primary" disabled={busy || code.length !== 6}>
            {t(locale, 'login.verify')}
          </button>
          <div className="row">
            <button type="button" className="link" onClick={() => sendCode()} disabled={busy}>
              {t(locale, 'login.resend')}
            </button>
            <button type="button" className="link" onClick={() => setStep('email')}>
              {t(locale, 'login.changeEmail')}
            </button>
          </div>
          {process.env.NODE_ENV !== 'production' && (
            <p className="muted small">{t(locale, 'login.devHint')}</p>
          )}
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
