'use client';

import { ApiError } from '@speakloop/api-client';
import type { Accent, PlacementState } from '@speakloop/core';
import { t, type MessageKey } from '@speakloop/i18n';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { useLocale } from '../lib/locale';

/**
 * Lecture provisoire des questions d'écoute par la synthèse vocale du navigateur,
 * dans l'accent choisi, tant que les audios du test ne sont pas générés.
 */
function speak(text: string, accent: Accent) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const lang = accent === 'uk' ? 'en-GB' : 'en-US';
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === lang);
  if (voice) u.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

/** Test de positionnement adaptatif (F-05), écran 3 des maquettes. */
export function PlacementTest() {
  const locale = useLocale();
  const router = useRouter();
  const [state, setState] = useState<PlacementState | null>(null);
  const [hasCurrent, setHasCurrent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [choice, setChoice] = useState<number | null>(null);
  const [accent, setAccent] = useState<Accent>('us');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserApi
      .me()
      .then((me) => {
        setAccent(me.preferredAccent ?? 'us');
        return browserApi.placement.current().then(
          () => setHasCurrent(true),
          () => setHasCurrent(false),
        );
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace('/connexion');
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function run(action: () => Promise<PlacementState>) {
    setBusy(true);
    setError(null);
    try {
      setState(await action());
      setChoice(null);
    } catch (err) {
      setError(errorMessage(err, locale));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted">…</p>;

  // Introduction
  if (!state) {
    return (
      <section className="card stack">
        <h1>{t(locale, 'placement.title')}</h1>
        <p className="muted">{t(locale, 'placement.intro')}</p>
        {hasCurrent && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => run(browserApi.placement.current)}
          >
            {t(locale, 'placement.resume')}
          </button>
        )}
        <button
          type="button"
          className={hasCurrent ? 'secondary' : 'primary'}
          disabled={busy}
          onClick={() => run(browserApi.placement.start)}
        >
          {t(locale, 'placement.start')}
        </button>
        <Link href="/compte">{t(locale, 'placement.skip')}</Link>
        {error && <p className="error">{error}</p>}
      </section>
    );
  }

  // Résultat
  if (state.done && state.result) {
    const r = state.result;
    return (
      <section className="card stack">
        <h1>{t(locale, 'placement.resultTitle', { level: r.level })}</h1>
        <p className="muted">{t(locale, 'placement.resultScore', { score: r.score })}</p>
        <ul className="skills">
          {Object.entries(r.bySkill).map(([skill, tally]) => (
            <li key={skill}>
              <span>{t(locale, `placement.skill.${skill}` as MessageKey)}</span>
              <b>
                {t(locale, 'placement.resultSkill', { correct: tally.correct, total: tally.total })}
              </b>
            </li>
          ))}
        </ul>
        <Link className="button primary" href={`/niveaux/${encodeURIComponent(r.level)}`}>
          {t(locale, 'placement.startLevel', { level: r.level })}
        </Link>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => run(browserApi.placement.start)}
        >
          {t(locale, 'placement.retake')}
        </button>
      </section>
    );
  }

  // Question
  const q = state.question!;
  return (
    <section className="card stack">
      <div className="row between">
        <span className="pill">{t(locale, `placement.skill.${q.skill}` as MessageKey)}</span>
        <span className="muted small">
          {t(locale, 'placement.progress', { position: state.position, total: state.total })}
        </span>
      </div>
      <div className="progress" aria-hidden="true">
        <div style={{ width: `${((state.position - 1) / state.total) * 100}%` }} />
      </div>
      {q.skill === 'listening' && (
        <div className="stack">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              q.audioUrl
                ? void new Audio(q.audioUrl).play()
                : q.speakText && speak(q.speakText, accent)
            }
          >
            ▶ {t(locale, 'placement.listen')} ({accent.toUpperCase()})
          </button>
          <p className="muted small">{t(locale, 'placement.listenHint')}</p>
        </div>
      )}
      <p className="question" lang="en">
        {q.prompt}
      </p>
      <div role="radiogroup" className="stack">
        {q.choices.map((c, i) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={choice === i}
            className={`choice ${choice === i ? 'selected' : ''}`}
            lang="en"
            onClick={() => setChoice(i)}
          >
            {c}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="primary"
        disabled={busy || choice === null}
        onClick={() =>
          run(() => browserApi.placement.answer({ questionId: q.id, choice: choice! }))
        }
      >
        {t(locale, 'placement.next')}
      </button>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
