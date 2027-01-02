'use client';

import type { UnitDetail } from '@speakloop/core';
import { t } from '@speakloop/i18n';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../../../lib/api';
import { useLocale } from '../../../lib/locale';

/** Fiche A4 de l'unité (F-30) : texte, vocabulaire, grammaire, questions. « Enregistrer en PDF » depuis l'impression. */
export function SheetPage({ slug }: { slug: string }) {
  const locale = useLocale();
  const [unit, setUnit] = useState<UnitDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserApi.units.get(slug).then(setUnit, (err) => setError(errorMessage(err, locale)));
  }, [slug]);

  if (error) return <p className="error">{error}</p>;
  if (!unit) return <p className="muted">…</p>;
  if (!unit.study || !unit.segments)
    return <p className="muted">{t(locale, 'unit.printLocked')}</p>;

  const s = unit.study;
  return (
    <article className="sheet">
      <div className="no-print row between">
        <Link href={`/unites/${unit.slug}`}>← {unit.title}</Link>
        <button type="button" className="primary" onClick={() => window.print()}>
          {t(locale, 'unit.print')}
        </button>
      </div>
      <header>
        <span className="muted small">
          SpeakLoop · {unit.level} · {t(locale, 'catalog.module', { number: unit.module.number })} ·{' '}
          {unit.module.title}
        </span>
        <h1 lang="en">{unit.passageTitle}</h1>
      </header>
      <p className="sheet-text" lang="en">
        {unit.segments.map((seg) => seg.text).join(' ')}
      </p>
      {s.vocabulary.length > 0 && (
        <>
          <h2>{t(locale, 'unit.step.vocabulary')}</h2>
          <table className="sheet-vocab">
            <tbody>
              {s.vocabulary.map((v) => (
                <tr key={v.id}>
                  <td lang="en">
                    <b>{v.word}</b> <span className="muted">{v.partOfSpeech}</span>
                    <br />
                    <i>{v.exampleEn}</i>
                  </td>
                  <td>
                    {v.translationFr}
                    <br />
                    <span className="muted" lang="en">
                      {v.definitionEn}
                    </span>
                  </td>
                  <td className="boxes" aria-hidden="true">
                    ☐☐☐☐☐
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {s.grammar && (
        <>
          <h2>{s.grammar.titleFr}</h2>
          <p>{s.grammar.explanationFr}</p>
          <ul lang="en">
            {s.grammar.examplesEn.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          {s.grammar.tipFr && <p>{s.grammar.tipFr}</p>}
        </>
      )}
      {s.review && (
        <>
          <h2>{t(locale, 'unit.reviewGrammar')}</h2>
          {s.review.grammarRecap.map((g) => (
            <div key={g.point}>
              <b>{g.point}</b>
              <ol lang="en">
                {g.items.map((it) => (
                  <li key={it.sentence}>{it.sentence}</li>
                ))}
              </ol>
            </div>
          ))}
        </>
      )}
      <h2>{t(locale, 'unit.questions')}</h2>
      <ol lang="en">
        {s.prompts.map((p) => (
          <li key={p.id}>{p.text}</li>
        ))}
      </ol>
    </article>
  );
}
