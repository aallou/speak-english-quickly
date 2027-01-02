'use client';

import { ApiError } from '@speakloop/api-client';
import { LEVEL_CODES, type AdminPlacementQuestion, type LevelCode } from '@speakloop/core';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../../lib/api';

const SKILLS = { grammar: 'Grammaire', vocabulary: 'Vocabulaire', listening: 'Écoute' } as const;

/** Banque de questions du test de positionnement (F-60). */
export function PlacementBank() {
  const [questions, setQuestions] = useState<AdminPlacementQuestion[] | null>(null);
  const [level, setLevel] = useState<LevelCode | 'all'>('all');
  const [editing, setEditing] = useState<AdminPlacementQuestion | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = () =>
    browserApi.admin.placementQuestions().then(
      (r) => setQuestions(r.questions),
      (e) => setErr(errorMessage(e, 'fr')),
    );
  useEffect(() => void load(), []);

  async function save() {
    if (!editing) return;
    setErr(null);
    try {
      await browserApi.admin.savePlacementQuestion({
        ...editing,
        transcript: editing.transcript?.trim() || null,
        choices: editing.choices.map((c) => c.trim()).filter(Boolean),
      });
      setEditing(null);
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errorMessage(e, 'fr'));
    }
  }

  if (!questions) return <p className="muted">…</p>;
  const shown = questions.filter((q) => level === 'all' || q.level === level);
  const count = (l: LevelCode) => questions.filter((q) => q.level === l && q.active).length;

  return (
    <div className="stack">
      <div className="row between">
        <h1>Test de positionnement</h1>
        <button
          className="button primary"
          onClick={() => {
            setIsNew(true);
            setEditing({
              id: `pl-${(level === 'all' ? 'b1' : level).toLowerCase().replace('+', 'p')}-`,
              skill: 'grammar',
              level: level === 'all' ? 'B1' : level,
              prompt: '',
              transcript: null,
              choices: ['', '', '', ''],
              answer: 0,
              active: true,
            });
          }}
        >
          + Nouvelle question
        </button>
      </div>
      <div className="admin-tabs">
        <button aria-pressed={level === 'all'} onClick={() => setLevel('all')}>
          Toutes ({questions.length})
        </button>
        {LEVEL_CODES.map((l) => (
          <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)}>
            {l} ({count(l)})
          </button>
        ))}
      </div>

      {editing && (
        <section className="card stack" data-testid="question-form">
          <div className="grid-2">
            <div className="field">
              <label>Identifiant</label>
              <input
                value={editing.id}
                disabled={!isNew}
                onChange={(e) => setEditing({ ...editing, id: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Niveau</label>
              <select
                value={editing.level}
                onChange={(e) => setEditing({ ...editing, level: e.target.value as LevelCode })}
              >
                {LEVEL_CODES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Compétence</label>
              <select
                value={editing.skill}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    skill: e.target.value as AdminPlacementQuestion['skill'],
                  })
                }
              >
                {Object.entries(SKILLS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Active</label>
              <select
                value={editing.active ? 'oui' : 'non'}
                onChange={(e) => setEditing({ ...editing, active: e.target.value === 'oui' })}
              >
                <option>oui</option>
                <option>non</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label>Question</label>
            <textarea
              value={editing.prompt}
              onChange={(e) => setEditing({ ...editing, prompt: e.target.value })}
            />
          </div>
          {editing.skill === 'listening' && (
            <div className="field">
              <label>Transcription (lue à l’écoute)</label>
              <textarea
                value={editing.transcript ?? ''}
                onChange={(e) => setEditing({ ...editing, transcript: e.target.value })}
              />
            </div>
          )}
          <div className="field">
            <label>Choix (cochez la bonne réponse)</label>
            {editing.choices.map((c, i) => (
              <div key={i} className="row tight">
                <input
                  type="radio"
                  style={{ width: 'auto' }}
                  checked={editing.answer === i}
                  onChange={() => setEditing({ ...editing, answer: i })}
                  aria-label={`Bonne réponse : choix ${i + 1}`}
                />
                <input
                  value={c}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      choices: editing.choices.map((x, j) => (j === i ? e.target.value : x)),
                    })
                  }
                />
              </div>
            ))}
          </div>
          <div className="row">
            <button className="button primary" onClick={save}>
              Enregistrer
            </button>
            <button className="link-button" onClick={() => setEditing(null)}>
              Annuler
            </button>
          </div>
        </section>
      )}
      {err && <p className="error">{err}</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Niveau</th>
            <th>Compétence</th>
            <th>Question</th>
            <th>Réponse</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {shown.map((q) => (
            <tr key={q.id} className={q.active ? '' : 'muted'}>
              <td>{q.level}</td>
              <td className="small">{SKILLS[q.skill]}</td>
              <td className="grow">
                {q.prompt}
                <div className="muted small">{q.id}</div>
              </td>
              <td className="small">{q.choices[q.answer]}</td>
              <td>
                <button
                  className="link-button"
                  onClick={() => {
                    setIsNew(false);
                    setEditing(q);
                  }}
                >
                  Modifier
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
