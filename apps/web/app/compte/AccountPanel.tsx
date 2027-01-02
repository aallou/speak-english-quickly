'use client';

import { ApiError } from '@speakloop/api-client';
import type { Accent, EntitlementInfo, Locale, User } from '@speakloop/core';
import { t } from '@speakloop/i18n';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { useLocale, useSetLocale } from '../lib/locale';

/** Mon compte : profil (F-04), accent préféré, déconnexion, suppression du compte. */
export function AccountPanel() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nameStatus, setNameStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [rights, setRights] = useState<EntitlementInfo[]>([]);
  const uiLocale = useLocale();
  const setLocale = useSetLocale();
  const locale: Locale = user?.locale ?? uiLocale;

  useEffect(() => {
    browserApi
      .me()
      .then((u) => {
        setUser(u);
        setName(u.name ?? '');
        void browserApi.entitlements().then(
          (r) => setRights(r.entitlements),
          () => undefined,
        );
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace('/connexion');
        else setError(errorMessage(err, 'fr'));
      });
  }, [router]);

  async function update(body: Parameters<typeof browserApi.updateMe>[0], showStatus = true) {
    setError(null);
    try {
      setUser(await browserApi.updateMe(body));
      if (showStatus) setStatus(t(locale, 'account.saved'));
      return true;
    } catch (err) {
      setError(errorMessage(err, locale));
      return false;
    }
  }

  async function leave(action: 'logout' | 'logoutAll' | 'deleteMe') {
    try {
      await browserApi[action]();
      router.replace('/connexion');
    } catch (err) {
      setError(errorMessage(err, locale));
    }
  }

  if (!user) return <p className="muted">…</p>;

  return (
    <div className="stack">
      <h1>{t(locale, 'account.title')}</h1>
      <section className="card stack">
        <p className="muted">{user.email}</p>
        <form
          className="row"
          onSubmit={async (e: FormEvent) => {
            e.preventDefault();
            setNameStatus('saving');
            setStatus(null);
            const ok = await update({ name: name.trim() || null }, false);
            setNameStatus(ok ? 'saved' : 'idle');
          }}
        >
          <label htmlFor="name" className="grow">
            {t(locale, 'account.name')}
            <input
              id="name"
              value={name}
              maxLength={60}
              onChange={(e) => {
                setName(e.target.value);
                setNameStatus('idle');
              }}
            />
          </label>
          <button
            type="submit"
            className="secondary"
            disabled={nameStatus !== 'idle' || name.trim() === (user.name ?? '')}
          >
            {t(locale, nameStatus === 'saved' ? 'account.saved' : 'account.save')}
          </button>
        </form>
        <div className="row between">
          <span>{t(locale, 'accent.preferred')}</span>
          <div role="group" aria-label={t(locale, 'accent.preferred')} className="segmented">
            {(['us', 'uk'] as Accent[]).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={user.preferredAccent === a}
                onClick={() => update({ preferredAccent: a })}
              >
                {a.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="row between">
          <span>{t(locale, 'account.language')}</span>
          <div role="group" aria-label={t(locale, 'account.language')} className="segmented">
            {(['fr', 'en'] as Locale[]).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={user.locale === l}
                onClick={async () => {
                  if (await update({ locale: l })) setLocale(l);
                }}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="row between">
          <label htmlFor="goal">{t(locale, 'dash.goalEdit')}</label>
          <select
            id="goal"
            value={user.dailyGoalMin}
            onChange={(e) => update({ dailyGoalMin: Number(e.target.value) })}
          >
            {[5, 10, 15, 20, 30, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </div>
        <div className="row between">
          <span>{t(locale, 'account.placement')}</span>
          <span>
            <b>{user.placementLevel ?? t(locale, 'account.placementNone')}</b>{' '}
            <Link href="/positionnement">
              {t(locale, user.placementLevel ? 'placement.retake' : 'placement.start')}
            </Link>
          </span>
        </div>
        {status && (
          <p className="ok small" role="status">
            {status}
          </p>
        )}
      </section>
      <section className="card stack" data-testid="rights">
        <h2>{t(locale, 'account.rights')}</h2>
        {rights.length === 0 && <p className="muted">{t(locale, 'account.rightsNone')}</p>}
        {rights.map((r) => (
          <div key={r.id} className="row between">
            <span>
              <b>{r.levels.join(' + ')}</b> · {r.offerName}
            </span>
            <span className={`small ${r.active ? 'muted' : 'error'}`}>
              {!r.active
                ? t(locale, 'account.rightExpired')
                : r.expiresAt
                  ? t(locale, 'activate.until', {
                      date: new Date(r.expiresAt).toLocaleDateString(locale),
                    })
                  : t(locale, 'activate.forever')}
            </span>
          </div>
        ))}
        <Link href="/activer">{t(locale, 'account.enterCode')}</Link>
      </section>
      <section className="card stack">
        <button type="button" className="secondary" onClick={() => leave('logout')}>
          {t(locale, 'account.logout')}
        </button>
        <button type="button" className="secondary" onClick={() => leave('logoutAll')}>
          {t(locale, 'account.logoutAll')}
        </button>
        {confirmDelete ? (
          <div className="stack">
            <p className="error">{t(locale, 'account.deleteConfirm')}</p>
            <div className="row">
              <button type="button" className="danger" onClick={() => leave('deleteMe')}>
                {t(locale, 'account.deleteYes')}
              </button>
              <button type="button" className="link" onClick={() => setConfirmDelete(false)}>
                {t(locale, 'account.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="link danger-text" onClick={() => setConfirmDelete(true)}>
            {t(locale, 'account.delete')}
          </button>
        )}
      </section>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <Link href="/tableau-de-bord">{t(locale, 'nav.dashboard')}</Link>
        <Link href="/niveaux">{t(locale, 'nav.levels')}</Link>
      </div>
    </div>
  );
}
