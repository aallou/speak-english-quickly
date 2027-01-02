'use client';

import { ApiError } from '@speakloop/api-client';
import {
  LEVEL_CODES,
  UNIT_STEPS,
  resolveFlags,
  type AdminFlags,
  type FeatureFlags,
  type FlagKey,
  type LevelCode,
} from '@speakloop/core';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../../lib/api';

/** Libellés et choix de chaque paramètre (cahier, §6.1). */
const FLAGS: { key: FlagKey; label: string; help: string; choices?: [string, string][] }[] = [
  {
    key: 'unitOrder',
    label: 'Ordre des unités',
    help: 'Imposé : une unité s’ouvre quand la précédente est terminée.',
    choices: [
      ['sequential', 'Imposé'],
      ['free', 'Libre'],
    ],
  },
  {
    key: 'listensToUnlockText',
    label: 'Écoutes avant le texte',
    help: 'Nombre d’écoutes complètes avant de débloquer le texte.',
  },
  {
    key: 'unitCompletionRequires',
    label: 'Étapes pour terminer une unité',
    help: 'Étapes à faire avant « Terminer l’unité ».',
  },
  {
    key: 'freeUnitsPerLevel',
    label: 'Unités gratuites par niveau',
    help: 'Les premières unités de chaque niveau, ouvertes à tous.',
  },
  {
    key: 'defaultAccent',
    label: 'Accent par défaut',
    help: 'Quand l’apprenant n’a pas encore choisi.',
    choices: [
      ['us', 'Américain'],
      ['uk', 'Britannique'],
    ],
  },
  {
    key: 'accessMode',
    label: 'Mode d’accès',
    help: 'L’abonnement viendra après le MVP.',
    choices: [
      ['codes', 'Codes'],
      ['codes+subscription', 'Codes et abonnement'],
    ],
  },
  {
    key: 'vocabValidation',
    label: 'Validation du vocabulaire',
    help: 'Automatique : avec l’IA (V2).',
    choices: [
      ['self', 'Par l’apprenant'],
      ['auto', 'Automatique'],
    ],
  },
  { key: 'aiPractice', label: 'Pratique avec l’IA', help: 'V2.' },
];

const STEP_LABELS: Record<string, string> = {
  listen: 'Écouter',
  shadow: 'Shadowing',
  read: 'Lire',
  vocabulary: 'Vocabulaire',
  speak: 'Oral',
};

function show(key: FlagKey, value: unknown): string {
  const f = FLAGS.find((x) => x.key === key);
  if (Array.isArray(value)) return value.map((v) => STEP_LABELS[v] ?? v).join(', ') || 'aucune';
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  return f?.choices?.find(([v]) => v === value)?.[1] ?? String(value);
}

/** Paramètres activables, modifiables sans redéployer (F-66), pour tous ou pour un niveau. */
export function FlagsAdmin() {
  const [data, setData] = useState<AdminFlags | null>(null);
  const [scope, setScope] = useState<LevelCode | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => browserApi.admin.flags().then(setData, (e) => setErr(errorMessage(e, 'fr')));
  useEffect(() => void load(), []);

  if (!data) return <p className="muted">…</p>;
  const rows = data.rows.map((r) => ({
    key: r.key,
    scope: r.scope,
    scopeId: r.level,
    value: r.value,
  }));
  const effective: FeatureFlags = resolveFlags(rows, scope ?? undefined);
  const inherited: FeatureFlags = scope ? resolveFlags(rows) : data.defaults;
  const own = (key: string) =>
    data.rows.find((r) => r.key === key && (scope ? r.level === scope : r.scope === 'global'));

  async function set(key: FlagKey, value: unknown) {
    setErr(null);
    setMsg(null);
    try {
      await browserApi.admin.setFlag(key, scope, value);
      await load();
      setMsg('Enregistré ✓ : pris en compte dès la prochaine page vue par les apprenants.');
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errorMessage(e, 'fr'));
    }
  }

  return (
    <div className="stack">
      <h1>Paramètres</h1>
      <div className="admin-tabs">
        <button aria-pressed={scope === null} onClick={() => setScope(null)}>
          Tous les niveaux
        </button>
        {LEVEL_CODES.map((l) => (
          <button key={l} aria-pressed={scope === l} onClick={() => setScope(l)}>
            {l}
          </button>
        ))}
      </div>
      <p className="muted small">
        {scope
          ? `Un réglage propre à ${scope} prend le pas sur celui de tous les niveaux.`
          : 'Réglages communs à tous les niveaux.'}
      </p>
      {msg && <p className="ok small">{msg}</p>}
      {err && <p className="error small">{err}</p>}
      <table className="admin-table">
        <tbody>
          {FLAGS.map((f) => {
            const value = effective[f.key];
            const mine = own(f.key);
            return (
              <tr key={f.key} data-testid={`flag-${f.key}`}>
                <td className="grow">
                  <b>{f.label}</b>
                  <div className="muted small">{f.help}</div>
                  <div className="muted small">
                    {mine ? 'Réglé ici' : `Hérité : ${show(f.key, inherited[f.key])}`}
                  </div>
                </td>
                <td style={{ minWidth: 220 }}>
                  {f.choices ? (
                    <select
                      value={String(value)}
                      onChange={(e) => set(f.key, e.target.value)}
                      aria-label={f.label}
                    >
                      {f.choices.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  ) : typeof value === 'boolean' ? (
                    <select
                      value={value ? 'oui' : 'non'}
                      onChange={(e) => set(f.key, e.target.value === 'oui')}
                      aria-label={f.label}
                    >
                      <option value="oui">Oui</option>
                      <option value="non">Non</option>
                    </select>
                  ) : typeof value === 'number' ? (
                    <input
                      type="number"
                      min={0}
                      defaultValue={value}
                      key={`${scope}-${value}`}
                      aria-label={f.label}
                      onBlur={(e) =>
                        Number(e.target.value) !== value && set(f.key, Number(e.target.value))
                      }
                    />
                  ) : (
                    <div className="stack tight">
                      {UNIT_STEPS.map((s) => (
                        <label key={s} className="row tight small">
                          <input
                            type="checkbox"
                            style={{ width: 'auto' }}
                            checked={(value as string[]).includes(s)}
                            onChange={(e) =>
                              set(
                                f.key,
                                e.target.checked
                                  ? [...(value as string[]), s]
                                  : (value as string[]).filter((x) => x !== s),
                              )
                            }
                          />
                          {STEP_LABELS[s]}
                        </label>
                      ))}
                    </div>
                  )}
                </td>
                <td>
                  {mine && (
                    <button className="link-button small" onClick={() => set(f.key, null)}>
                      Revenir à l’héritage
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
