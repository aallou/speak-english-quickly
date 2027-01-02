'use client';

import {
  ADMIN_CODES_PAGE_SIZE,
  type AdminCodeRow,
  type AdminCodesQuery,
  type AdminOffers,
} from '@speakloop/core';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { browserApi, errorMessage } from '../../lib/api';
import { RevokeDialog, type RevokeTarget } from './RevokeDialog';

const STATUS = {
  available: { label: 'Disponible', pill: 'pill' },
  used: { label: 'Utilisé', pill: 'pill pill-ok' },
  expired: { label: 'Expiré', pill: 'pill pill-muted' },
  revoked: { label: 'Révoqué', pill: 'pill pill-revoked' },
} as const;

const date = (iso: string) => new Date(iso).toLocaleDateString('fr');
/** Un code révoqué reste modifiable tant que l'accès qu'il a ouvert est en cours. */
const canRevoke = (c: AdminCodeRow) => c.status !== 'revoked' || c.accessActive;
const toTarget = (rows: AdminCodeRow[]): RevokeTarget => ({
  codes: rows.map((c) => c.code),
  total: rows.filter((c) => c.status !== 'revoked').length,
  used: rows.filter((c) => c.accessActive).length,
});

/** Tous les codes générés : état, qui les a utilisés, révocation un par un ou par sélection. */
export function CodesList({
  offers,
  initialBatchId,
  onRevoked,
}: {
  offers: AdminOffers['offers'];
  initialBatchId: string;
  onRevoked: () => void;
}) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState<AdminCodesQuery>({
    batchId: initialBatchId,
    page: 1,
  });
  const [data, setData] = useState<{ codes: AdminCodeRow[]; total: number } | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [target, setTarget] = useState<RevokeTarget | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    browserApi.admin.codes(query).then(
      (r) => {
        if (!current) return;
        // La dernière page peut disparaître après une révocation.
        if (r.codes.length === 0 && Number(query.page) > 1) return setQuery({ ...query, page: 1 });
        setData(r);
        setErr(null);
      },
      (e) => current && setErr(errorMessage(e, 'fr')),
    );
    return () => {
      current = false;
    };
  }, [query]);

  /** Tout changement de filtre ou de page vide la sélection : on ne révoque que ce qu'on voit. */
  function change(next: Partial<AdminCodesQuery>) {
    setSelected(new Set());
    setMsg(null);
    setQuery({ ...query, page: 1, ...next });
  }

  const codes = data?.codes ?? [];
  const selectable = codes.filter(canRevoke);
  const chosen = codes.filter((c) => selected.has(c.code));
  const page = Number(query.page ?? 1);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / ADMIN_CODES_PAGE_SIZE));

  function toggle(code: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(code);
    else next.delete(code);
    setSelected(next);
  }

  return (
    <section className="card stack" data-testid="codes-list">
      <form
        className="grid-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          change({ q: search.trim() });
        }}
      >
        <div className="field">
          <label htmlFor="codes-q">Code, email ou prénom</label>
          <div className="row tight">
            <input
              id="codes-q"
              className="grow"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="button secondary small">Rechercher</button>
          </div>
        </div>
        <div className="field">
          <label htmlFor="codes-status">État</label>
          <select
            id="codes-status"
            value={query.status ?? ''}
            onChange={(e) =>
              change({ status: (e.target.value || undefined) as AdminCodesQuery['status'] })
            }
          >
            <option value="">Tous</option>
            <option value="available">Disponibles</option>
            <option value="used">Utilisés</option>
            <option value="expired">Expirés</option>
            <option value="revoked">Révoqués</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="codes-batch">Lot</label>
          <select
            id="codes-batch"
            value={query.batchId ?? ''}
            onChange={(e) => change({ batchId: e.target.value })}
          >
            <option value="">Tous les lots</option>
            {offers.flatMap((o) =>
              o.batches.map((b) => (
                <option key={b.batchId} value={b.batchId}>
                  {o.name} · {b.batchId}
                </option>
              )),
            )}
          </select>
        </div>
      </form>

      {msg && (
        <p className="ok" role="status">
          {msg}
        </p>
      )}
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}

      {data && (
        <div className="row between">
          <span className="muted small">
            {data.total} code{data.total > 1 ? 's' : ''}
          </span>
          <button
            className="button danger small"
            disabled={chosen.length === 0}
            onClick={() => setTarget(toTarget(chosen))}
          >
            Révoquer la sélection ({chosen.length})
          </button>
        </div>
      )}
      {data && codes.length === 0 && <p className="muted">Aucun code ne correspond.</p>}
      {codes.length > 0 && (
        <div className="table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Sélectionner tous les codes de la page"
                    disabled={selectable.length === 0}
                    checked={selectable.length > 0 && chosen.length === selectable.length}
                    onChange={(e) =>
                      setSelected(new Set(e.target.checked ? selectable.map((c) => c.code) : []))
                    }
                  />
                </th>
                <th>Code</th>
                <th>État</th>
                <th>Utilisé par</th>
                <th>Offre</th>
                <th>Créé le</th>
                <th>À saisir avant</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.code}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Sélectionner ${c.code}`}
                      disabled={!canRevoke(c)}
                      checked={selected.has(c.code)}
                      onChange={(e) => toggle(c.code, e.target.checked)}
                    />
                  </td>
                  <td className="code-text">{c.code}</td>
                  <td className="nowrap">
                    <span className={STATUS[c.status].pill}>{STATUS[c.status].label}</span>
                  </td>
                  <td className="small">
                    {c.user ? (
                      <Link href={`/admin/utilisateurs?id=${c.user.id}`}>{c.user.email}</Link>
                    ) : c.redeemedAt ? (
                      'Compte supprimé'
                    ) : (
                      '—'
                    )}
                    {c.redeemedAt && (
                      <div className="muted">
                        {c.user?.name && `${c.user.name} · `}le {date(c.redeemedAt)} · accès{' '}
                        {c.accessActive ? 'en cours' : 'terminé'}
                      </div>
                    )}
                  </td>
                  <td className="small">{c.offerName}</td>
                  <td className="small nowrap">{date(c.createdAt)}</td>
                  <td className="small nowrap">{c.expiresAt ? date(c.expiresAt) : '—'}</td>
                  <td className="nowrap">
                    {canRevoke(c) && (
                      <button
                        className="link-button small"
                        aria-label={`${c.status === 'revoked' ? 'Retirer l’accès de' : 'Révoquer'} ${c.code}`}
                        onClick={() => setTarget(toTarget([c]))}
                      >
                        {c.status === 'revoked' ? 'Retirer l’accès' : 'Révoquer'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="row between">
          <button
            className="button secondary small"
            disabled={page <= 1}
            onClick={() => change({ page: page - 1 })}
          >
            Précédents
          </button>
          <span className="small">
            Page {page} sur {pages}
          </span>
          <button
            className="button secondary small"
            disabled={page >= pages}
            onClick={() => change({ page: page + 1 })}
          >
            Suivants
          </button>
        </div>
      )}
      {target && (
        <RevokeDialog
          target={target}
          onClose={() => setTarget(null)}
          onDone={(m) => {
            setTarget(null);
            change({ page });
            setMsg(m);
            onRevoked();
          }}
        />
      )}
    </section>
  );
}
