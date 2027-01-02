'use client';

import { ApiError } from '@speakloop/api-client';
import type { Accent, TimingsBody, UnitFile } from '@speakloop/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { spreadTimings } from './unitTemplate';

type Saved = { unit: UnitFile; publishIssues: string[] };
type Row = { index: number; start: string; end: string };

const sec = (ms: number) => (ms / 1000).toFixed(2);
const ms = (s: string) => Math.round(Number(s.replace(',', '.')) * 1000);

/** Durée d'un fichier audio, lue par le navigateur. */
function readDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const a = new Audio();
    const url = URL.createObjectURL(file);
    a.preload = 'metadata';
    a.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(a.duration * 1000);
    };
    a.onerror = () => reject(new Error('Fichier audio illisible'));
    a.src = url;
  });
}

/**
 * Audio d'un accent (F-61) : téléversement du fichier, écoute, et horodatage des phrases
 * (à la main avec la position de lecture, réparti automatiquement, ou importé d'un JSON
 * produit par scripts/audio/generate_kokoro.py).
 */
export function AudioPanel({
  unit,
  accent,
  onSaved,
}: {
  unit: UnitFile;
  accent: Accent;
  onSaved: (r: Saved) => void;
}) {
  const info = unit.audio[accent];
  const audioRef = useRef<HTMLAudioElement>(null);
  const stopAt = useRef<number | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [words, setWords] = useState<TimingsBody['word_timings']>(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const reset = useCallback(() => {
    const byIndex = new Map((info?.segment_timings ?? []).map((t) => [t.index, t]));
    setRows(
      unit.segments.map((s) => {
        const t = byIndex.get(s.index);
        return { index: s.index, start: t ? sec(t.start_ms) : '', end: t ? sec(t.end_ms) : '' };
      }),
    );
    setWords(undefined);
  }, [info?.segment_timings, unit.segments]);

  useEffect(reset, [reset]);

  const loadUrl = useCallback(() => {
    browserApi.admin.audioUrl(unit.id, accent).then(
      (r) => setUrl(r.url),
      () => setUrl(null),
    );
  }, [unit.id, accent]);
  useEffect(loadUrl, [loadUrl, info?.file]);

  function fail(e: unknown) {
    setErr(
      e instanceof ApiError && e.issues?.length ? e.issues.join(' ; ') : errorMessage(e, 'fr'),
    );
  }

  async function upload(file: File) {
    setBusy(true);
    setErr(null);
    try {
      const duration = await readDuration(file);
      await browserApi.admin.uploadAudio(unit.id, accent, file, duration);
      onSaved(await browserApi.admin.unit(unit.id));
      setMsg(`Fichier envoyé (${sec(duration)} s)`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function importJson(file: File) {
    setErr(null);
    try {
      const data = JSON.parse(await file.text());
      // Fichier d'unité entier (content/…json) ou seulement l'objet audio d'un accent.
      const src = data.audio?.[accent] ?? data;
      if (!Array.isArray(src.segment_timings)) throw new Error('segment_timings introuvable');
      const byIndex = new Map<number, { start_ms: number; end_ms: number }>(
        src.segment_timings.map((t: { index: number; start_ms: number; end_ms: number }) => [
          t.index,
          t,
        ]),
      );
      setRows(
        unit.segments.map((s) => {
          const t = byIndex.get(s.index);
          return { index: s.index, start: t ? sec(t.start_ms) : '', end: t ? sec(t.end_ms) : '' };
        }),
      );
      setWords(Array.isArray(src.word_timings) ? src.word_timings : undefined);
      setMsg(
        `Horodatage importé${src.word_timings ? ` (avec ${src.word_timings.length} mots)` : ''} : vérifiez puis enregistrez.`,
      );
    } catch (e) {
      setErr(`Fichier non reconnu : ${(e as Error).message}`);
    }
  }

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      const segment_timings = rows
        .filter((r) => r.start !== '' && r.end !== '')
        .map((r) => ({ index: r.index, start_ms: ms(r.start), end_ms: ms(r.end) }));
      const r = await browserApi.admin.saveTimings(unit.id, accent, {
        segment_timings,
        ...(words && { word_timings: words }),
      });
      onSaved(r);
      setMsg(`Horodatage enregistré (${segment_timings.length} phrase(s)) ✓`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  function setRow(i: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setMsg(null);
  }
  const now = () => sec((audioRef.current?.currentTime ?? 0) * 1000);

  function playRow(r: Row) {
    const a = audioRef.current;
    if (!a || r.start === '') return;
    a.currentTime = ms(r.start) / 1000;
    stopAt.current = r.end === '' ? null : ms(r.end) / 1000;
    void a.play();
  }

  const label = accent === 'us' ? 'Accent américain (US)' : 'Accent britannique (UK)';
  return (
    <section className="card stack" data-testid={`audio-${accent}`}>
      <div className="row between">
        <h2>{label}</h2>
        <span className="muted small">
          {info?.voice} · {info?.status ?? 'to_generate'}
          {info?.duration_ms ? ` · ${sec(info.duration_ms)} s` : ''}
        </span>
      </div>
      {url ? (
        <audio
          ref={audioRef}
          src={url}
          controls
          style={{ width: '100%' }}
          onTimeUpdate={(e) => {
            if (stopAt.current !== null && e.currentTarget.currentTime >= stopAt.current) {
              e.currentTarget.pause();
              stopAt.current = null;
            }
          }}
        />
      ) : (
        <p className="muted">Pas encore de fichier.</p>
      )}
      <div className="row">
        <label className="button secondary small">
          {url ? 'Remplacer le fichier audio' : 'Téléverser le fichier audio'}
          <input
            type="file"
            accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg"
            hidden
            disabled={busy}
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
        </label>
        <label className="button secondary small">
          Importer un horodatage (JSON)
          <input
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
          />
        </label>
        {info?.duration_ms && (
          <button
            className="button secondary small"
            onClick={() => {
              const spread = spreadTimings(unit.segments, info.duration_ms!);
              setRows(
                spread.map((t) => ({ index: t.index, start: sec(t.start_ms), end: sec(t.end_ms) })),
              );
              setMsg('Phrases réparties sur la durée : ajustez-les en écoutant.');
            }}
          >
            Répartir automatiquement
          </button>
        )}
      </div>

      {url && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Phrase</th>
              <th>Début (s)</th>
              <th>Fin (s)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.index} className="timing-row">
                <td className="muted">{r.index}</td>
                <td className="grow small" lang="en">
                  {unit.segments[i]?.text}
                </td>
                <td>
                  <div className="row tight">
                    <input
                      value={r.start}
                      inputMode="decimal"
                      onChange={(e) => setRow(i, { start: e.target.value })}
                    />
                    <button
                      className="link-button small"
                      title="Position de lecture"
                      onClick={() => setRow(i, { start: now() })}
                    >
                      ⏱
                    </button>
                  </div>
                </td>
                <td>
                  <div className="row tight">
                    <input
                      value={r.end}
                      inputMode="decimal"
                      onChange={(e) => setRow(i, { end: e.target.value })}
                    />
                    <button
                      className="link-button small"
                      title="Position de lecture (et début de la phrase suivante)"
                      onClick={() => {
                        const t = now();
                        setRow(i, { end: t });
                        if (rows[i + 1] && rows[i + 1]!.start === '') setRow(i + 1, { start: t });
                      }}
                    >
                      ⏱
                    </button>
                  </div>
                </td>
                <td>
                  <button
                    className="link-button"
                    aria-label={`Écouter la phrase ${r.index}`}
                    onClick={() => playRow(r)}
                  >
                    ▶
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {url && (
        <div className="row">
          <button className="button primary small" onClick={save} disabled={busy}>
            Enregistrer l’horodatage
          </button>
          <button className="link-button small" onClick={reset}>
            Annuler
          </button>
        </div>
      )}
      {msg && <p className="ok small">{msg}</p>}
      {err && <p className="error small">{err}</p>}
      <p className="muted small">
        ⏱ copie la position de lecture. Le surlignage mot à mot de l’étape Lire vient d’un
        horodatage par mot : importez le fichier produit par <code>generate_kokoro.py</code>.
      </p>
    </section>
  );
}
