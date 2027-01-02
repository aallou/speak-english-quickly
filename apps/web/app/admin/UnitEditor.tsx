'use client';

import { ApiError } from '@speakloop/api-client';
import { LEVEL_CODES, type LevelCode, type UnitFile } from '@speakloop/core';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { browserApi, errorMessage } from '../lib/api';
import { AudioPanel } from './AudioPanel';
import { blankUnit, emptyWord, normalizeUnit, splitSentences, unitSlug } from './unitTemplate';

type Tab = 'text' | 'vocabulary' | 'grammar' | 'review' | 'prompts' | 'audio' | 'json';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  );
}

const lines = (s: string) => s.split('\n');

/**
 * Éditeur d'unité (F-60, F-61, F-65) : texte et phrases, vocabulaire, grammaire,
 * questions orales, audios et horodatage, brouillon et publication.
 */
export function UnitEditor({ slug }: { slug: string | null }) {
  const router = useRouter();
  const creating = slug === null;
  const [unit, setUnit] = useState<UnitFile | null>(
    creating ? blankUnit('B1', 2, '', 1, 'standard') : null,
  );
  const [publishIssues, setPublishIssues] = useState<string[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('text');
  const [busy, setBusy] = useState(false);
  const [json, setJson] = useState('');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!slug) return;
    browserApi.admin.unit(slug).then(
      (r) => {
        setUnit(r.unit);
        setPublishIssues(r.publishIssues);
      },
      (e) => setIssues([errorMessage(e, 'fr')]),
    );
  }, [slug]);

  if (!unit)
    return issues.length ? <p className="error">{issues[0]}</p> : <p className="muted">…</p>;

  const u = unit;
  const edit = (patch: Partial<UnitFile>) => {
    setUnit({ ...u, ...patch });
    setDirty(true);
    setMessage(null);
  };

  function fail(err: unknown) {
    setIssues(
      err instanceof ApiError && err.issues?.length ? err.issues : [errorMessage(err, 'fr')],
    );
  }

  async function save() {
    setBusy(true);
    setIssues([]);
    try {
      const body = normalizeUnit(u);
      if (creating) {
        const r = await browserApi.admin.createUnit(body);
        router.replace(`/admin/unites/${r.unit.id}`);
        return;
      }
      const r = await browserApi.admin.saveUnit(body);
      setUnit(r.unit);
      setPublishIssues(r.publishIssues);
      setDirty(false);
      setMessage('Enregistré ✓');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function setPublished(publish: boolean) {
    setBusy(true);
    setIssues([]);
    try {
      if (publish) await browserApi.admin.publish(u.id);
      else await browserApi.admin.unpublish(u.id);
      setUnit({ ...u, status: publish ? 'published' : 'draft' });
      setMessage(publish ? 'Unité publiée ✓' : 'Unité repassée en brouillon');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function placement(p: Partial<Pick<UnitFile, 'level' | 'module' | 'number' | 'kind'>>) {
    const next = { ...u, ...p };
    if (p.kind === 'review') next.number = 4;
    const fresh =
      p.kind && p.kind !== u.kind
        ? blankUnit(next.level, next.module, next.module_title_fr, next.number, next.kind)
        : next;
    edit({
      ...fresh,
      title: u.title,
      theme_fr: u.theme_fr,
      passage: u.passage,
      segments: u.segments,
      speaking_prompts: u.speaking_prompts,
      id: unitSlug(next.level, next.module, next.number, next.kind),
    });
  }

  const tabs: [Tab, string][] = [
    ['text', 'Texte et phrases'],
    ...(u.kind === 'standard'
      ? ([
          ['vocabulary', `Vocabulaire (${u.vocabulary?.length ?? 0})`],
          ['grammar', 'Grammaire'],
        ] as [Tab, string][])
      : ([['review', 'Révision']] as [Tab, string][])),
    ['prompts', 'Questions orales'],
    ...(!creating ? ([['audio', 'Audio et horodatage']] as [Tab, string][]) : []),
    ['json', 'JSON'],
  ];

  return (
    <div className="stack">
      <Link href="/admin">← Contenu</Link>
      <div className="row between">
        <div>
          <span className="muted small">
            {u.level} · Module {u.module} · {u.kind === 'review' ? 'Révision' : `Unité ${u.number}`}{' '}
            · {u.id}
          </span>
          <h1>{creating ? 'Nouvelle unité' : u.title || 'Sans titre'}</h1>
        </div>
        {!creating && (
          <span className={`pill ${u.status === 'published' ? 'pill-ok' : ''}`}>
            {u.status === 'published' ? 'Publiée' : 'Brouillon'}
          </span>
        )}
      </div>

      {creating && (
        <section className="card grid-2">
          <Field label="Niveau">
            <select
              value={u.level}
              onChange={(e) => placement({ level: e.target.value as LevelCode })}
            >
              {LEVEL_CODES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
          <Field label="Module (numéro)">
            <input
              type="number"
              min={1}
              max={12}
              value={u.module}
              onChange={(e) => placement({ module: Number(e.target.value) })}
            />
          </Field>
          <Field label="Titre du module">
            <input
              value={u.module_title_fr}
              onChange={(e) => edit({ module_title_fr: e.target.value })}
              placeholder="Nouveau départ"
            />
          </Field>
          <Field label="Type">
            <select
              value={u.kind}
              onChange={(e) => placement({ kind: e.target.value as UnitFile['kind'] })}
            >
              <option value="standard">Unité</option>
              <option value="review">Révision</option>
            </select>
          </Field>
          {u.kind === 'standard' && (
            <Field label="Numéro dans le module">
              <select
                value={u.number}
                onChange={(e) => placement({ number: Number(e.target.value) })}
              >
                {[1, 2, 3].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </Field>
          )}
        </section>
      )}

      <div className="admin-tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              if (k === 'json') setJson(JSON.stringify(u, null, 2));
              setTab(k);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'text' && (
        <section className="card stack">
          <div className="grid-2">
            <Field label="Titre (anglais)">
              <input value={u.title} onChange={(e) => edit({ title: e.target.value })} lang="en" />
            </Field>
            <Field label="Thème (français)">
              <input value={u.theme_fr} onChange={(e) => edit({ theme_fr: e.target.value })} />
            </Field>
            <Field label="Titre du texte">
              <input
                value={u.passage.title}
                lang="en"
                onChange={(e) => edit({ passage: { ...u.passage, title: e.target.value } })}
              />
            </Field>
          </div>
          <Field label={`Texte (${u.passage.text.split(/\s+/).filter(Boolean).length} mots)`}>
            <textarea
              rows={12}
              lang="en"
              value={u.passage.text}
              onChange={(e) => edit({ passage: { ...u.passage, text: e.target.value } })}
            />
          </Field>
          <div className="row between">
            <label>
              Phrases du shadowing ({u.segments.filter((s) => s.text.trim()).length}), une par ligne
            </label>
            <button
              className="button secondary small"
              onClick={() =>
                edit({
                  segments: splitSentences(u.passage.text).map((text, i) => ({
                    index: i + 1,
                    text,
                  })),
                })
              }
            >
              Découper le texte en phrases
            </button>
          </div>
          <textarea
            rows={10}
            lang="en"
            value={u.segments.map((s) => s.text).join('\n')}
            onChange={(e) =>
              edit({ segments: lines(e.target.value).map((text, i) => ({ index: i + 1, text })) })
            }
          />
          <p className="muted small">
            Changer le nombre de phrases fait perdre l’horodatage des phrases en trop : à refaire
            dans l’onglet Audio.
          </p>
        </section>
      )}

      {tab === 'vocabulary' && u.vocabulary && (
        <section className="card stack">
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Mot</th>
                  <th>Forme dans le texte</th>
                  <th>Nature</th>
                  <th>Traduction</th>
                  <th>Définition (EN)</th>
                  <th>Exemple (EN)</th>
                  <th>US</th>
                  <th>UK</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {u.vocabulary.map((v, i) => {
                  const set = (k: keyof typeof v, value: string) =>
                    edit({
                      vocabulary: u.vocabulary!.map((w, j) => (j === i ? { ...w, [k]: value } : w)),
                    });
                  const cell = (k: keyof typeof v, width = 140) => (
                    <td>
                      <input
                        style={{ minWidth: width }}
                        value={v[k] ?? ''}
                        onChange={(e) => set(k, e.target.value)}
                      />
                    </td>
                  );
                  return (
                    <tr key={i}>
                      <td className="muted">{i + 1}</td>
                      {cell('word')}
                      {cell('form_in_text')}
                      {cell('part_of_speech', 90)}
                      {cell('translation_fr')}
                      {cell('definition_en', 220)}
                      {cell('example_en', 220)}
                      {cell('variant_us', 90)}
                      {cell('variant_uk', 90)}
                      <td>
                        <button
                          className="link-button"
                          aria-label="Retirer"
                          onClick={() =>
                            edit({ vocabulary: u.vocabulary!.filter((_, j) => j !== i) })
                          }
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button
            className="button secondary small"
            onClick={() => edit({ vocabulary: [...u.vocabulary!, emptyWord()] })}
          >
            + Ajouter un mot
          </button>
          <p className="muted small">Une unité compte 15 mots, chacun présent dans le texte.</p>
        </section>
      )}

      {tab === 'grammar' && u.grammar && (
        <section className="card stack">
          <Field label="Point de grammaire">
            <input
              value={u.grammar.title_fr}
              onChange={(e) => edit({ grammar: { ...u.grammar!, title_fr: e.target.value } })}
            />
          </Field>
          <Field label="Explication">
            <textarea
              rows={6}
              value={u.grammar.explanation_fr}
              onChange={(e) => edit({ grammar: { ...u.grammar!, explanation_fr: e.target.value } })}
            />
          </Field>
          <Field label="Exemples en anglais (un par ligne)">
            <textarea
              rows={5}
              lang="en"
              value={u.grammar.examples_en.join('\n')}
              onChange={(e) =>
                edit({ grammar: { ...u.grammar!, examples_en: lines(e.target.value) } })
              }
            />
          </Field>
          <Field label="Astuce (facultatif)">
            <input
              value={u.grammar.tip_fr ?? ''}
              onChange={(e) => edit({ grammar: { ...u.grammar!, tip_fr: e.target.value } })}
            />
          </Field>
        </section>
      )}

      {tab === 'review' && (
        <section className="card stack">
          <Field label="Unités reprises (numéros séparés par des virgules)">
            <input
              value={(u.covers_units ?? []).join(', ')}
              onChange={(e) =>
                edit({
                  covers_units: e.target.value
                    .split(',')
                    .map((n) => Number(n.trim()))
                    .filter((n) => Number.isInteger(n) && n > 0),
                })
              }
            />
          </Field>
          <JsonField
            label="Vocabulaire repris (JSON)"
            value={u.recycled_vocabulary ?? []}
            onChange={(v) => edit({ recycled_vocabulary: v as unknown[] })}
          />
          <JsonField
            label="Exercices de rappel de grammaire (JSON)"
            value={u.grammar_recap ?? []}
            onChange={(v) => edit({ grammar_recap: v as unknown[] })}
          />
        </section>
      )}

      {tab === 'prompts' && (
        <section className="card stack">
          <Field label="Questions orales en anglais (une par ligne, 4 conseillées)">
            <textarea
              rows={6}
              lang="en"
              value={u.speaking_prompts.join('\n')}
              onChange={(e) => edit({ speaking_prompts: lines(e.target.value) })}
            />
          </Field>
        </section>
      )}

      {tab === 'audio' && !creating && (
        <div className="stack">
          {dirty && (
            <p className="error">Enregistrez d’abord vos modifications du texte et des phrases.</p>
          )}
          {(['us', 'uk'] as const).map((accent) => (
            <AudioPanel
              key={accent}
              unit={u}
              accent={accent}
              onSaved={(r) => {
                setUnit(r.unit);
                setPublishIssues(r.publishIssues);
              }}
            />
          ))}
        </div>
      )}

      {tab === 'json' && (
        <section className="card stack">
          <p className="muted small">
            L’unité au format des fichiers de <code>content/</code>. Vous pouvez coller un fichier
            entier, puis « Appliquer ». Les audios se changent dans l’onglet Audio.
          </p>
          <textarea
            className="mono"
            rows={24}
            value={json}
            onChange={(e) => setJson(e.target.value)}
          />
          <div className="row">
            <button
              className="button secondary"
              onClick={() => {
                try {
                  const parsed = JSON.parse(json) as UnitFile;
                  edit({
                    ...parsed,
                    id: creating ? parsed.id : u.id,
                    level: creating ? parsed.level : u.level,
                  });
                  setIssues([]);
                } catch {
                  setIssues(['JSON invalide']);
                }
              }}
            >
              Appliquer
            </button>
            <a
              className="button secondary"
              download={`${u.id}.json`}
              href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(u, null, 2) + '\n')}`}
            >
              Télécharger le fichier
            </a>
          </div>
        </section>
      )}

      {!creating && publishIssues.length > 0 && (
        <section className="card stack tight">
          <b>Avant de publier</b>
          <ul className="issues">
            {publishIssues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      )}

      {issues.length > 0 && (
        <ul className="issues" data-testid="issues">
          {issues.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
      <div className="sticky-actions">
        <button className="button primary" onClick={save} disabled={busy}>
          {creating ? 'Créer le brouillon' : 'Enregistrer'}
        </button>
        {!creating && u.status === 'draft' && (
          <button
            className="button secondary"
            onClick={() => setPublished(true)}
            disabled={busy || dirty || publishIssues.length > 0}
          >
            Publier
          </button>
        )}
        {!creating && u.status === 'published' && (
          <button className="button secondary" onClick={() => setPublished(false)} disabled={busy}>
            Repasser en brouillon
          </button>
        )}
        {!creating && (
          <Link href={`/unites/${u.id}`} target="_blank">
            Prévisualiser ↗
          </Link>
        )}
        {message && <span className="ok">{message}</span>}
        {dirty && <span className="muted small">Modifications non enregistrées</span>}
      </div>
    </div>
  );
}

function JsonField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const [text, setText] = useState(JSON.stringify(value, null, 2));
  const [bad, setBad] = useState(false);
  return (
    <Field label={label}>
      <textarea
        className="mono"
        rows={8}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            onChange(JSON.parse(e.target.value));
            setBad(false);
          } catch {
            setBad(true);
          }
        }}
      />
      {bad && <span className="error small">JSON invalide</span>}
    </Field>
  );
}
