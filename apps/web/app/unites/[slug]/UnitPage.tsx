'use client';

import {
  alignTextToWords,
  wordAt,
  type Accent,
  type UnitDetail,
  type UnitStep,
} from '@speakloop/core';
import { t, type MessageKey } from '@speakloop/i18n';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { browserApi, errorMessage } from '../../lib/api';
import { addGuestListen, addGuestStep, guestMarks, guestUnit } from '../../lib/guest';
import { SpeakStep, VocabularyStep } from './StudySteps';
import { SPEEDS, useUnitAudio, type UnitAudio } from './useUnitAudio';
import { useLocale } from '../../lib/locale';

type Tab = UnitStep;
const TABS: UnitStep[] = ['listen', 'shadow', 'read', 'vocabulary', 'speak'];

function fmt(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Page unité, étapes Écouter, Shadowing et Lire (F-20 à F-23). */
export function UnitPage({ slug }: { slug: string }) {
  const locale = useLocale();
  const [unit, setUnit] = useState<UnitDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('listen');
  const [accent, setAccent] = useState<Accent>('us');
  const [notice, setNotice] = useState<string | null>(null);
  const [guest, setGuest] = useState(false);
  const accentSet = useRef(false);

  const load = useCallback(async () => {
    try {
      let u = await browserApi.units.get(slug);
      if (!u.progress) {
        // Visiteur (mode invité) : progression gardée dans le navigateur, fusionnée à la connexion.
        const g = guestUnit(slug);
        if (g.listenCount > 0) u = await browserApi.units.get(slug, g.listenCount);
        const marks = guestMarks();
        u = {
          ...u,
          progress: {
            listenCount: g.listenCount,
            listensRequired: 3,
            stepsDone: g.stepsDone,
            completedAt: null,
            oralAnswers: 0,
            missing: ['speak'],
          },
          study: u.study && {
            ...u.study,
            vocabulary: u.study.vocabulary.map((v) => ({ ...v, marks: marks[v.id] ?? 0 })),
          },
        };
        setGuest(true);
      }
      setUnit(u);
      if (!accentSet.current) {
        accentSet.current = true;
        setAccent(u.accent);
      }
    } catch (err) {
      setError(errorMessage(err, locale));
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  // Temps de pratique (objectif quotidien) : une minute comptée chaque minute où la page est
  // visible et utilisée (clic, touche, ou audio en cours de lecture).
  const loaded = !!unit;
  useEffect(() => {
    if (guest || !loaded) return;
    let lastActive = Date.now();
    const active = () => (lastActive = Date.now());
    window.addEventListener('pointerdown', active);
    window.addEventListener('keydown', active);
    const id = setInterval(() => {
      const playing = [...document.querySelectorAll('audio')].some((a) => !a.paused);
      if (playing) lastActive = Date.now();
      if (document.visibilityState === 'visible' && Date.now() - lastActive < 120_000) {
        void browserApi.activityPing().catch(() => undefined);
      }
    }, 60_000);
    return () => {
      clearInterval(id);
      window.removeEventListener('pointerdown', active);
      window.removeEventListener('keydown', active);
    };
  }, [guest, loaded]);

  const onCompleteListen = useCallback(
    async (playedMs: number) => {
      if (!unit) return;
      if (guest) {
        const n = addGuestListen(slug);
        setNotice(t(locale, n === 3 ? 'unit.textUnlocked' : 'unit.listenCounted'));
        await load();
        return;
      }
      try {
        const res = await browserApi.units.listen(slug, { accent, playedMs });
        if (!res.counted) {
          setNotice(t(locale, 'unit.listenNotCounted'));
          return;
        }
        setNotice(
          t(
            locale,
            res.textUnlocked && !unit.textUnlocked ? 'unit.textUnlocked' : 'unit.listenCounted',
          ),
        );
        await load();
      } catch (err) {
        setError(errorMessage(err, locale));
      }
    },
    [unit, guest, slug, accent, load],
  );

  if (error && !unit) return <p className="error">{error}</p>;
  if (!unit) return <p className="muted">…</p>;

  const required = unit.progress?.listensRequired ?? 3;
  const listenCount = unit.progress?.listenCount ?? 0;

  async function changeAccent(a: Accent) {
    setAccent(a);
    if (!guest) await browserApi.units.setAccent(slug, a).catch(() => undefined);
  }

  async function markStep(step: UnitStep) {
    if (guest) addGuestStep(slug, step);
    else await browserApi.units.markStep(slug, step).catch(() => undefined);
    await load();
  }

  return (
    <div className="stack">
      <Link href={`/niveaux/${encodeURIComponent(unit.level)}`}>← {t(locale, 'unit.back')}</Link>
      <header className="stack tight">
        <span className="muted small">
          {unit.kind === 'review'
            ? `${unit.level} · ${t(locale, 'catalog.module', { number: unit.module.number })} · ${t(locale, 'unit.review')}`
            : t(locale, 'unit.moduleUnit', {
                level: unit.level,
                module: unit.module.number,
                number: unit.number,
              })}
        </span>
        <h1 lang="en">{unit.title}</h1>
        <span className="muted">{unit.themeFr}</span>
      </header>

      <nav className="stepper" aria-label={t(locale, 'unit.steps')}>
        <ol>
          {TABS.map((s, i) => {
            const done = unit.progress?.stepsDone.includes(s);
            const stepLocked = s !== 'listen' && !unit.textUnlocked;
            const state = tab === s ? 'current' : done ? 'done' : stepLocked ? 'locked' : 'todo';
            return (
              <li key={s} className={`stepper-item ${state}`}>
                <button
                  type="button"
                  disabled={stepLocked}
                  aria-current={tab === s ? 'step' : undefined}
                  aria-label={t(locale, `unit.step.${s}` as MessageKey)}
                  title={stepLocked ? t(locale, 'unit.stepLockedHint', { required }) : undefined}
                  onClick={() => setTab(s)}
                  data-testid={`step-${s}`}
                >
                  <span className="stepper-dot" aria-hidden="true">
                    {stepLocked ? '🔒' : done && tab !== s ? '✓' : i + 1}
                  </span>
                  <span className="stepper-label">{t(locale, `unit.step.${s}` as MessageKey)}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="stepper-current muted small">
          {t(locale, 'unit.stepOf', { n: TABS.indexOf(tab) + 1, total: TABS.length })} ·{' '}
          {t(locale, `unit.step.${tab}` as MessageKey)}
        </p>
      </nav>

      <div className="row between">
        <span className="muted small">{t(locale, 'unit.accent')}</span>
        <div role="group" aria-label={t(locale, 'unit.accent')} className="segmented">
          {(['us', 'uk'] as Accent[]).map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={accent === a}
              onClick={() => changeAccent(a)}
            >
              {a.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <UnitBody
        key={accent}
        unit={unit}
        accent={accent}
        tab={tab}
        required={required}
        listenCount={listenCount}
        onCompleteListen={onCompleteListen}
        onMarkStep={markStep}
        onChanged={load}
        guest={guest}
      />
      {unit.textUnlocked && (
        <Link href={`/unites/${unit.slug}/fiche`} className="small">
          🖨 {t(locale, 'unit.printable')}
        </Link>
      )}
      {notice && (
        <p className="ok small" role="status">
          {notice}
        </p>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function UnitBody(props: {
  unit: UnitDetail;
  accent: Accent;
  tab: Tab;
  required: number;
  listenCount: number;
  onCompleteListen: (playedMs: number) => void;
  onMarkStep: (step: UnitStep) => Promise<void>;
  onChanged: () => Promise<void>;
  guest: boolean;
}) {
  const locale = useLocale();
  const { unit, accent, tab, required } = props;
  const audio = useUnitAudio(unit, accent, props.onCompleteListen);

  if (!audio.ready && tab !== 'vocabulary' && tab !== 'speak')
    return <p className="card muted">{t(locale, 'unit.audioMissing')}</p>;

  const locked = !unit.textUnlocked && tab !== 'listen';
  return (
    <section className="card stack">
      {tab === 'listen' && <ListenStep audio={audio} {...props} />}
      {locked && <p className="muted">{t(locale, 'unit.locked', { required })}</p>}
      {tab === 'shadow' && !locked && <ShadowStep audio={audio} {...props} />}
      {tab === 'read' && !locked && <ReadStep audio={audio} {...props} />}
      {tab === 'vocabulary' && !locked && <VocabularyStep audio={audio} {...props} />}
      {tab === 'speak' && !locked && <SpeakStep {...props} />}
    </section>
  );
}

function Player({ audio, unit }: { audio: UnitAudio; unit: UnitDetail }) {
  const locale = useLocale();
  return (
    <div className="stack">
      <div className="row">
        <button
          type="button"
          className="primary play"
          onClick={audio.playing ? audio.pause : audio.play}
          aria-label={t(locale, audio.playing ? 'unit.pause' : 'unit.play')}
        >
          {audio.playing ? '❚❚' : '▶'}
        </button>
        <input
          className="grow seek"
          type="range"
          min={0}
          max={audio.durationMs}
          step={100}
          value={Math.min(audio.positionMs, audio.durationMs)}
          onChange={(e) => audio.seek(Number(e.target.value))}
          aria-label="Position"
        />
        <span className="small muted time">
          {fmt(audio.positionMs)} / {fmt(audio.durationMs)}
        </span>
      </div>
      <div className="row between">
        <div role="group" aria-label={t(locale, 'unit.speed')} className="segmented">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={audio.speed === s}
              onClick={() => audio.setSpeed(s)}
            >
              ×{String(s).replace('.', ',')}
            </button>
          ))}
        </div>
        {unit.audio.us.segments.length > 0 && (
          <label className="small row tight">
            <input
              type="checkbox"
              checked={audio.loopSegment}
              onChange={(e) => audio.setLoopSegment(e.target.checked)}
            />
            {t(locale, 'unit.loop')}
          </label>
        )}
      </div>
    </div>
  );
}

function ListenStep({
  audio,
  unit,
  required,
  listenCount,
  guest,
}: {
  audio: UnitAudio;
  unit: UnitDetail;
  required: number;
  listenCount: number;
  guest: boolean;
}) {
  const locale = useLocale();
  return (
    <>
      <p className="muted">{t(locale, 'unit.listenHint', { required })}</p>
      <Player audio={audio} unit={unit} />
      <div className="row">
        <div className="dots" aria-hidden="true">
          {Array.from({ length: required }, (_, i) => (
            <span key={i} className={i < listenCount ? 'on' : ''} />
          ))}
        </div>
        <b data-testid="listen-count">
          {t(locale, 'unit.listenCount', { count: Math.min(listenCount, required), required })}
        </b>
      </div>
      {guest && (
        <Link href="/connexion" className="small">
          {t(locale, 'unit.guestHint')}
        </Link>
      )}
    </>
  );
}

function ShadowStep({
  audio,
  unit,
  accent,
  onMarkStep,
}: {
  audio: UnitAudio;
  unit: UnitDetail;
  accent: Accent;
  onMarkStep: (step: UnitStep) => Promise<void>;
}) {
  const locale = useLocale();
  const segments = unit.segments ?? [];
  const timings = unit.audio[accent].segments;
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'listening' | 'repeating'>('idle');
  const [auto, setAuto] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRange = audio.stopRange;

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    stopRange();
    setPhase('idle');
    setAuto(false);
  }, [stopRange]);
  // En quittant l'étape : on arrête la lecture et le minuteur.
  useEffect(() => stop, [stop]);

  const playRange = audio.playRange;
  const playAt = useCallback(
    (idx: number, chain: boolean) => {
      const tm = timings[idx];
      if (!tm) return;
      setI(idx);
      setPhase('listening');
      playRange(tm.startMs, tm.endMs, () => {
        setPhase('repeating');
        // Temps pour répéter : la durée de la phrase, plus une marge.
        timer.current = setTimeout(
          () => {
            setPhase('idle');
            if (idx === timings.length - 1) void onMarkStep('shadow');
            else if (chain) playAt(idx + 1, true);
          },
          (tm.endMs - tm.startMs) * 1.2 + 500,
        );
      });
    },
    [playRange, timings, onMarkStep],
  );

  const seg = segments[i];
  const done = unit.progress?.stepsDone.includes('shadow');
  return (
    <>
      <p className="muted">{t(locale, 'unit.shadowHint')}</p>
      <span className="muted small">
        {t(locale, 'unit.sentence', { n: i + 1, total: segments.length })}
      </span>
      <p className={`sentence ${phase}`} lang="en" data-testid="sentence">
        {seg?.text}
      </p>
      {phase === 'repeating' && <p className="pill repeat">{t(locale, 'unit.repeatNow')}</p>}
      <div className="row">
        <button
          type="button"
          className="secondary icon"
          disabled={i === 0}
          aria-label={t(locale, 'unit.prev')}
          onClick={() => setI(i - 1)}
        >
          ←
        </button>
        <button type="button" className="primary grow" onClick={() => playAt(i, false)}>
          ▶ {t(locale, 'unit.playSentence')}
        </button>
        <button
          type="button"
          className="secondary icon"
          disabled={i >= segments.length - 1}
          aria-label={t(locale, 'unit.next')}
          onClick={() => setI(i + 1)}
        >
          →
        </button>
      </div>
      {auto ? (
        <button type="button" className="link" onClick={stop}>
          {t(locale, 'unit.stop')}
        </button>
      ) : (
        <button
          type="button"
          className="link"
          onClick={() => {
            setAuto(true);
            playAt(i, true);
          }}
        >
          {t(locale, 'unit.autoplay')}
        </button>
      )}
      <StepDone done={!!done} canMark onMark={() => onMarkStep('shadow')} />
    </>
  );
}

function ReadStep({
  audio,
  unit,
  accent,
  onMarkStep,
}: {
  audio: UnitAudio;
  unit: UnitDetail;
  accent: Accent;
  onMarkStep: (step: UnitStep) => Promise<void>;
}) {
  const locale = useLocale();
  const words = unit.audio[accent].words ?? [];
  const text = (unit.segments ?? []).map((s) => s.text).join(' ');
  const tokens = useMemo(() => alignTextToWords(text, words), [text, words]);
  const current = wordAt(words, audio.positionMs);
  const done = unit.progress?.stepsDone.includes('read');
  return (
    <>
      <p className="muted">{t(locale, 'unit.readHint')}</p>
      <Player audio={audio} unit={unit} />
      <h2 lang="en" className="passage-title">
        {unit.passageTitle}
      </h2>
      <p className="passage" lang="en" data-testid="passage">
        {tokens.map((tok, k) =>
          tok.wordIndex === null ? (
            <span key={k}>{tok.text}</span>
          ) : (
            <span
              key={k}
              className={`w ${tok.wordIndex === current && audio.positionMs > 0 ? 'now' : ''}`}
              data-i={tok.wordIndex}
              onClick={() => {
                audio.seek(words[tok.wordIndex!]!.startMs);
                audio.play();
              }}
            >
              {tok.text}
            </span>
          ),
        )}
      </p>
      <StepDone done={!!done} canMark onMark={() => onMarkStep('read')} />
    </>
  );
}

function StepDone({
  done,
  canMark,
  onMark,
}: {
  done: boolean;
  canMark: boolean;
  onMark: () => void;
}) {
  const locale = useLocale();
  if (done) return <p className="ok small">✓ {t(locale, 'unit.stepDone')}</p>;
  if (!canMark) return null;
  return (
    <button type="button" className="secondary" onClick={onMark}>
      {t(locale, 'unit.markDone')}
    </button>
  );
}
