'use client';

import { ApiError } from '@speakloop/api-client';
import { LEVEL_CODES, type AdminOffers, type LevelCode } from '@speakloop/core';
import { useEffect, useState, type FormEvent } from 'react';
import { browserApi, errorMessage } from '../../lib/api';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Offres et lots de codes d'activation : création, suivi de l'utilisation, export CSV (F-62). */
export function CodesAdmin() {
  const [offers, setOffers] = useState<AdminOffers['offers'] | null>(null);
  const [offerId, setOfferId] = useState('new');
  const [name, setName] = useState('');
  const [levels, setLevels] = useState<LevelCode[]>(['B1']);
  const [days, setDays] = useState('365');
  const [count, setCount] = useState('50');
  const [expires, setExpires] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = () =>
    browserApi.admin.offers().then(
      (r) => setOffers(r.offers),
      (e) => setErr(errorMessage(e, 'fr')),
    );
  useEffect(() => void load(), []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      const r = await browserApi.admin.createBatch({
        ...(offerId === 'new'
          ? {
              offer: {
                name: name || `Niveau ${levels.join(' + ')}`,
                levels,
                durationDays: days ? Number(days) : null,
              },
            }
          : { offerId }),
        count: Number(count),
        expiresAt: expires || null,
      });
      setMsg(`${r.count} codes créés (lot ${r.batchId}).`);
      await load();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errorMessage(e, 'fr'));
    }
  }

  if (!offers) return <p className="muted">…</p>;
  return (
    <div className="stack">
      <h1>Codes d’activation</h1>
      <form className="card stack" onSubmit={create} data-testid="batch-form">
        <h2>Nouveau lot</h2>
        <div className="grid-2">
          <div className="field">
            <label>Offre</label>
            <select value={offerId} onChange={(e) => setOfferId(e.target.value)}>
              <option value="new">Nouvelle offre…</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Nombre de codes</label>
            <input
              type="number"
              min={1}
              max={5000}
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>
          <div className="field">
            <label>À saisir avant le (facultatif)</label>
            <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
          </div>
        </div>
        {offerId === 'new' && (
          <div className="grid-2">
            <div className="field">
              <label>Nom de l’offre</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="B1 · un an"
              />
            </div>
            <div className="field">
              <label>Durée de l’accès en jours (vide = sans limite)</label>
              <input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} />
            </div>
            <div className="field">
              <label>Niveaux débloqués</label>
              <div className="row tight">
                {LEVEL_CODES.map((l) => (
                  <label key={l} className="chip">
                    <input
                      type="checkbox"
                      style={{ width: 'auto' }}
                      checked={levels.includes(l)}
                      onChange={(e) =>
                        setLevels(e.target.checked ? [...levels, l] : levels.filter((x) => x !== l))
                      }
                    />{' '}
                    {l}
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
        <button className="button primary" disabled={offerId === 'new' && levels.length === 0}>
          Créer les codes
        </button>
        {msg && <p className="ok">{msg}</p>}
        {err && <p className="error">{err}</p>}
      </form>

      {offers.map((o) => (
        <section key={o.id} className="card stack tight">
          <div className="row between">
            <b>{o.name}</b>
            <span className="muted small">
              {o.levels.join(' + ')} · {o.durationDays ? `${o.durationDays} jours` : 'sans limite'}
            </span>
          </div>
          {o.batches.length === 0 ? (
            <p className="muted small">Aucun lot.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Lot</th>
                  <th>Créé le</th>
                  <th>Utilisés</th>
                  <th>À saisir avant</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {o.batches.map((b) => (
                  <tr key={b.batchId}>
                    <td className="grow small">{b.batchId}</td>
                    <td className="nowrap small">
                      {new Date(b.createdAt).toLocaleDateString('fr')}
                    </td>
                    <td className="nowrap">
                      {b.redeemed} / {b.total}
                    </td>
                    <td className="nowrap small">
                      {b.expiresAt ? new Date(b.expiresAt).toLocaleDateString('fr') : '—'}
                    </td>
                    <td>
                      <a href={`${API}/v1/admin/code-batches/${encodeURIComponent(b.batchId)}/csv`}>
                        CSV
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
    </div>
  );
}
