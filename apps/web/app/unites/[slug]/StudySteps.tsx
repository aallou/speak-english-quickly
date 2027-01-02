'use client';

import {
  findPhrase,
  MARKS_TO_MASTER,
  type Accent,
  type RecordingPublic,
  type UnitDetail,
  type UnitStep,
} from '@speakloop/core';
import { t, type MessageKey } from '@speakloop/i18n';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browserApi, errorMessage } from '../../lib/api';
import { setGuestMarks } from '../../lib/guest';
import type { UnitAudio } from './useUnitAudio';
import { useLocale } from '../../lib/locale';

/** Fiche vocabulaire (F-25, F-26) et grammaire (F-24), ou contenu d'une révision. */
export function VocabularyStep({
  unit,
  accent,
  audio,
  onMarkStep,
  onChanged,
  guest,
}: {
  unit: UnitDetail;
  accent: Accent;
  audio: UnitAudio;
  onMarkStep: (step: UnitStep) => Promise<void>;
  onChanged: () => Promise<void>;
  guest: boolean;
}) {
  const locale = useLocale();
  const study = unit.study!;
  const words = unit.audio[accent].words ?? [];
  const [marks, setMarks] = useState<Record<string, number>>(() =>
    Object.fromEntries(study.vocabulary.map((v) => [v.id, v.marks])),
  );
  async function setWordMarks(id: string, value: number) {
    setMarks((m) => ({ ...m, [id]: value }));
    if (guest) setGuestMarks(id, value);
    else await browserApi.setWordMarks(id, value).catch(() => onChanged());
  }

  return (
    <>
      {study.vocabulary.length > 0 && (
        <>
          <p className="muted">{t(locale, 'unit.vocabHint')}</p>
          <ul className="vocab">
            {study.vocabulary.map((v) => {
              const clip = findPhrase(words, v.formInText);
              const shown = accent === 'uk' ? (v.variantUk ?? v.word) : (v.variantUs ?? v.word);
              const other = accent === 'uk' ? v.variantUs : v.variantUk;
              const m = marks[v.id] ?? 0;
              return (
                <li key={v.id} className="vocab-item" data-testid="vocab-item">
                  <div className="row between">
                    <div>
                      <b lang="en">{shown}</b> <span className="muted small">{v.partOfSpeech}</span>
                    </div>
                    {clip && (
                      <button
                        type="button"
                        className="secondary icon small-btn"
                        aria-label={t(locale, 'unit.hear')}
                        onClick={() => audio.playRange(clip.startMs, clip.endMs + 150)}
                      >
                        🔊
                      </button>
                    )}
                  </div>
                  {other && other !== shown && (
                    <span className="muted small">
                      {t(locale, 'unit.otherAccent', {
                        accent: accent === 'uk' ? 'US' : 'UK',
                        word: other,
                      })}
                    </span>
                  )}
                  <span lang="en">{v.definitionEn}</span>
                  <span className="muted">{v.translationFr}</span>
                  <i lang="en" className="small">
                    « {v.exampleEn} »
                  </i>
                  <div className="row between">
                    <div
                      className="marks"
                      role="group"
                      aria-label={t(locale, 'unit.marks', { count: m })}
                    >
                      {Array.from({ length: MARKS_TO_MASTER }, (_, i) => (
                        <button
                          key={i}
                          type="button"
                          className={`mark ${i < m ? 'on' : ''}`}
                          aria-pressed={i < m}
                          aria-label={`${i + 1}`}
                          onClick={() => setWordMarks(v.id, i + 1 === m ? i : i + 1)}
                        />
                      ))}
                    </div>
                    {m >= MARKS_TO_MASTER && (
                      <span className="chip chip-ok">{t(locale, 'unit.mastered')}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {study.grammar && (
        <div className="grammar stack tight">
          <span className="muted small">{t(locale, 'unit.grammar')}</span>
          <h2>{study.grammar.titleFr}</h2>
          <p>{study.grammar.explanationFr}</p>
          <ul lang="en">
            {study.grammar.examplesEn.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          {study.grammar.tipFr && (
            <p className="tip">
              <b>{t(locale, 'unit.tip')} :</b> {study.grammar.tipFr}
            </p>
          )}
        </div>
      )}

      {study.review && (
        <>
          <h2>{t(locale, 'unit.reviewVocab')}</h2>
          <ul className="chips" lang="en">
            {study.review.recycledVocabulary.map((w) => (
              <li key={w.word} className="chip">
                {w.word}{' '}
                <span className="muted">· {t(locale, 'unit.fromUnit', { n: w.from_unit })}</span>
              </li>
            ))}
          </ul>
          <h2>{t(locale, 'unit.reviewGrammar')}</h2>
          {study.review.grammarRecap.map((g) => (
            <div key={g.point} className="stack tight">
              <b>{g.point}</b>
              {g.items.map((it) => (
                <RecapItem key={it.sentence} sentence={it.sentence} answer={it.answer} />
              ))}
            </div>
          ))}
        </>
      )}

      <StepDoneButton unit={unit} step="vocabulary" onMarkStep={onMarkStep} />
    </>
  );
}

function RecapItem({ sentence, answer }: { sentence: string; answer: string }) {
  const locale = useLocale();
  const [shown, setShown] = useState(false);
  return (
    <div className="recap row between">
      <span lang="en">{shown ? sentence.replace('___', `[${answer}]`) : sentence}</span>
      {!shown && (
        <button type="button" className="link small" onClick={() => setShown(true)}>
          {t(locale, 'unit.showAnswer')}
        </button>
      )}
    </div>
  );
}

export function StepDoneButton({
  unit,
  step,
  onMarkStep,
}: {
  unit: UnitDetail;
  step: UnitStep;
  onMarkStep: (step: UnitStep) => Promise<void>;
}) {
  const locale = useLocale();
  if (unit.progress?.stepsDone.includes(step))
    return <p className="ok small">✓ {t(locale, 'unit.stepDone')}</p>;
  return (
    <button type="button" className="secondary" onClick={() => onMarkStep(step)}>
      {t(locale, 'unit.markDone')}
    </button>
  );
}

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const MAX_MS = 2 * 60 * 1000;

/** Enregistreur du micro pour une question orale (F-28). */
function Recorder({ onDone }: { onDone: (blob: Blob, durationMs: number) => Promise<void> }) {
  const locale = useLocale();
  const [state, setState] = useState<'idle' | 'recording' | 'saving'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    if (rec.current?.state === 'recording') rec.current.stop();
  }, []);
  useEffect(() => stop, [stop]);

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const durationMs = Date.now() - started.current;
        setState('saving');
        try {
          await onDone(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }), durationMs);
        } catch (err) {
          setError(errorMessage(err, locale));
        }
        setState('idle');
      };
      rec.current = mr;
      started.current = Date.now();
      setElapsed(0);
      mr.start();
      setState('recording');
      timer.current = setInterval(() => {
        const ms = Date.now() - started.current;
        setElapsed(ms);
        if (ms >= MAX_MS) stop();
      }, 250);
    } catch {
      setError(t(locale, 'unit.micDenied'));
    }
  }

  return (
    <div className="stack tight">
      {state === 'recording' ? (
        <button type="button" className="danger" onClick={stop}>
          ■ {t(locale, 'unit.stopRecording')} ·{' '}
          {t(locale, 'unit.recording', { time: fmt(elapsed) })}
        </button>
      ) : (
        <button type="button" className="primary" disabled={state === 'saving'} onClick={start}>
          ● {t(locale, 'unit.record')}
        </button>
      )}
      {error && <p className="error small">{error}</p>}
    </div>
  );
}

/** Questions orales avec enregistrement et historique (F-27, F-28), puis bouton Terminer (F-31). */
export function SpeakStep({
  unit,
  accent,
  onChanged,
  guest,
}: {
  unit: UnitDetail;
  accent: Accent;
  onChanged: () => Promise<void>;
  guest: boolean;
}) {
  const locale = useLocale();
  const prompts = unit.study!.prompts;
  const [recordings, setRecordings] = useState<RecordingPublic[]>([]);
  const [error, setError] = useState<string | null>(null);
  const signedIn = !guest;

  const loadRecordings = useCallback(async () => {
    if (!signedIn) return;
    setRecordings(await browserApi.units.recordings(unit.slug).catch(() => []));
  }, [signedIn, unit.slug]);
  useEffect(() => {
    void loadRecordings();
  }, [loadRecordings]);

  async function save(promptId: string, blob: Blob, durationMs: number) {
    await browserApi.units.uploadRecording(unit.slug, blob, { promptId, durationMs, accent });
    await loadRecordings();
    await onChanged();
  }

  async function remove(id: string) {
    await browserApi.units.deleteRecording(id).catch(() => undefined);
    await loadRecordings();
    await onChanged();
  }

  const router = useRouter();
  const [congrats, setCongrats] = useState(false);
  const levelPath = `/niveaux/${encodeURIComponent(unit.level)}`;

  // Après « Terminer l'unité » : félicitations quelques secondes, puis les unités du niveau.
  useEffect(() => {
    if (!congrats) return;
    const id = setTimeout(() => router.push(levelPath), 4000);
    return () => clearTimeout(id);
  }, [congrats, levelPath, router]);

  async function complete() {
    setError(null);
    try {
      await browserApi.units.complete(unit.slug);
      setCongrats(true);
      await onChanged();
    } catch (err) {
      setError(errorMessage(err, locale));
    }
  }

  const missing = unit.progress?.missing ?? [];
  return (
    <>
      <p className="muted">{t(locale, 'unit.speakHint')}</p>
      <ol className="prompts">
        {prompts.map((p) => {
          const mine = recordings.filter((r) => r.promptId === p.id);
          return (
            <li key={p.id} className="stack tight" data-testid="prompt">
              <b lang="en">{p.text}</b>
              {signedIn ? (
                <Recorder onDone={(blob, ms) => save(p.id, blob, ms)} />
              ) : (
                <span className="muted small">{t(locale, 'unit.guestHint')}</span>
              )}
              {mine.length > 0 && (
                <ul className="recordings">
                  {mine.map((r) => (
                    <li key={r.id} className="row" data-testid="recording">
                      {r.url && <audio controls src={r.url} preload="none" className="grow" />}
                      <span className="small muted">{fmt(r.durationMs)}</span>
                      <button type="button" className="link small" onClick={() => remove(r.id)}>
                        {t(locale, 'unit.delete')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      {signedIn &&
        (unit.progress?.completedAt ? (
          <p className="ok" data-testid="completed">
            {t(locale, 'unit.completed')}
          </p>
        ) : (
          <div className="stack tight">
            {missing.length > 0 && (
              <p className="muted small">
                {t(locale, 'unit.missing', {
                  steps: missing
                    .map((s) => t(locale, `unit.missing.${s}` as MessageKey))
                    .join(', '),
                })}
              </p>
            )}
            <button
              type="button"
              className="primary"
              disabled={missing.length > 0}
              onClick={complete}
            >
              {t(locale, 'unit.complete')}
            </button>
          </div>
        ))}
      {error && <p className="error">{error}</p>}
      {congrats && (
        <div className="modal-backdrop">
          <div
            className="modal card stack"
            role="dialog"
            aria-modal="true"
            aria-labelledby="congrats-title"
            data-testid="congrats"
          >
            <div className="modal-emoji" aria-hidden="true">
              🎉
            </div>
            <h2 id="congrats-title">{t(locale, 'unit.congratsTitle')}</h2>
            <p>{t(locale, 'unit.congratsText', { title: unit.title })}</p>
            <p className="muted small">{t(locale, 'unit.congratsNext', { level: unit.level })}</p>
            <button
              type="button"
              className="primary"
              autoFocus
              onClick={() => router.push(levelPath)}
            >
              {t(locale, 'unit.congratsGo')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
