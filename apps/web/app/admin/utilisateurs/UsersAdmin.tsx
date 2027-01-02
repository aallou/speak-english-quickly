'use client';

import { ApiError } from '@speakloop/api-client';
import type { AdminOffers, AdminUserDetail } from '@speakloop/core';
import { useEffect, useState, type FormEvent } from 'react';
import { browserApi, errorMessage } from '../../lib/api';

type Row = Awaited<ReturnType<typeof browserApi.admin.users>>['users'][number];

/** Utilisateurs : recherche, accès, blocage (F-63). */
export function UsersAdmin() {
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<Row[] | null>(null);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [offers, setOffers] = useState<AdminOffers['offers']>([]);
  const [grantOffer, setGrantOffer] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const search = async (query: string) => {
    try {
      setUsers((await browserApi.admin.users(query)).users);
    } catch (e) {
      setErr(errorMessage(e, 'fr'));
    }
  };
  useEffect(() => {
    void search('');
    // Lien direct depuis un code d'activation : /admin/utilisateurs?id=…
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) browserApi.admin.user(id).then(setDetail, (e) => setErr(errorMessage(e, 'fr')));
    browserApi.admin.offers().then(
      (r) => setOffers(r.offers),
      () => undefined,
    );
  }, []);

  async function act(fn: () => Promise<AdminUserDetail>) {
    setErr(null);
    try {
      setDetail(await fn());
      await search(q);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : errorMessage(e, 'fr'));
    }
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    void search(q);
  }

  return (
    <div className="stack">
      <h1>Utilisateurs</h1>
      <form className="row" onSubmit={onSearch}>
        <input
          className="grow"
          placeholder="Email ou prénom"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Rechercher"
        />
        <button className="button secondary">Rechercher</button>
      </form>
      {err && <p className="error">{err}</p>}

      {detail && (
        <section className="card stack" data-testid="user-detail">
          <div className="row between">
            <div>
              <h2>{detail.email}</h2>
              <span className="muted small">
                {detail.name ?? 'Sans prénom'} · inscrit le{' '}
                {new Date(detail.createdAt).toLocaleDateString('fr')} · dernière activité{' '}
                {detail.lastActiveDay ?? '—'} · niveau conseillé {detail.placementLevel ?? '—'} ·{' '}
                {detail.unitsCompleted} unité(s) terminée(s)
              </span>
            </div>
            <button className="link-button" onClick={() => setDetail(null)}>
              Fermer
            </button>
          </div>
          <div className="row">
            <button
              className={`button small ${detail.blocked ? 'secondary' : 'danger'}`}
              onClick={() =>
                act(() => browserApi.admin.updateUser(detail.id, { blocked: !detail.blocked }))
              }
            >
              {detail.blocked ? 'Débloquer le compte' : 'Bloquer le compte'}
            </button>
            <button
              className="button secondary small"
              onClick={() =>
                act(() =>
                  browserApi.admin.updateUser(detail.id, {
                    role: detail.role === 'admin' ? 'learner' : 'admin',
                  }),
                )
              }
            >
              {detail.role === 'admin' ? 'Retirer le rôle admin' : 'Nommer admin'}
            </button>
          </div>
          <h3>Accès</h3>
          {detail.entitlements.length === 0 && <p className="muted small">Aucun accès.</p>}
          <table className="admin-table">
            <tbody>
              {detail.entitlements.map((e) => (
                <tr key={e.id} className={e.active ? '' : 'muted'}>
                  <td>
                    <b>{e.levels.join(' + ')}</b> · {e.offerName}
                  </td>
                  <td className="small nowrap">
                    {{ code: 'code', subscription: 'abonnement', manual: 'manuel' }[e.source]}
                    {e.code && <span className="code-text"> {e.code}</span>}
                  </td>
                  <td className="small nowrap">
                    {e.expiresAt
                      ? `${e.active ? 'jusqu’au' : 'expiré le'} ${new Date(e.expiresAt).toLocaleDateString('fr')}`
                      : 'sans limite'}
                  </td>
                  <td>
                    {e.active && (
                      <button
                        className="link-button small"
                        onClick={() => act(() => browserApi.admin.revoke(e.id))}
                      >
                        Retirer
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row">
            <select
              value={grantOffer}
              onChange={(e) => setGrantOffer(e.target.value)}
              aria-label="Offre à accorder"
            >
              <option value="">Accorder une offre…</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.levels.join(' + ')})
                </option>
              ))}
            </select>
            <button
              className="button secondary small"
              disabled={!grantOffer}
              onClick={() => act(() => browserApi.admin.grant(detail.id, grantOffer))}
            >
              Accorder
            </button>
          </div>
        </section>
      )}

      {users && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Inscrit le</th>
              <th>Accès</th>
              <th>Terminées</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="grow">
                  <button
                    className="link-button"
                    onClick={() => act(() => browserApi.admin.user(u.id))}
                  >
                    {u.email}
                  </button>{' '}
                  {u.role === 'admin' && <span className="pill">admin</span>}{' '}
                  {u.blocked && <span className="pill">bloqué</span>}
                  {u.name && <div className="muted small">{u.name}</div>}
                </td>
                <td className="small nowrap">{new Date(u.createdAt).toLocaleDateString('fr')}</td>
                <td>{u.activeRights}</td>
                <td>{u.unitsCompleted}</td>
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {users?.length === 50 && (
        <p className="muted small">50 premiers résultats : affinez la recherche.</p>
      )}
    </div>
  );
}
