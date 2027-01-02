'use client';

import type { AdminContent } from '@speakloop/core';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { browserApi, errorMessage } from '../lib/api';

/** Arbre du contenu : niveaux → modules → unités, avec statut et état des audios. */
export function ContentTree() {
  const [content, setContent] = useState<AdminContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserApi.admin.content().then(setContent, (e) => setError(errorMessage(e, 'fr')));
  }, []);

  async function rename(id: string, current: string) {
    const titleFr = window.prompt('Titre du module', current)?.trim();
    if (!titleFr || titleFr === current) return;
    await browserApi.admin.renameModule(id, titleFr);
    setContent(await browserApi.admin.content());
  }

  if (error) return <p className="error">{error}</p>;
  if (!content) return <p className="muted">…</p>;
  return (
    <div className="stack">
      <div className="row between">
        <h1>Contenu</h1>
        <Link className="button primary" href="/admin/nouvelle-unite">
          + Nouvelle unité
        </Link>
      </div>
      {content.levels.map((l) => (
        <section key={l.code} className="stack tight">
          <h2>
            {l.code} · {l.title}
          </h2>
          {l.modules.length === 0 && <p className="muted small">Aucun module.</p>}
          {l.modules.map((m) => (
            <div key={m.id} className="card stack tight">
              <div className="row between">
                <b>
                  Module {m.number} · {m.titleFr}
                </b>
                <button className="link-button small" onClick={() => rename(m.id, m.titleFr)}>
                  Renommer
                </button>
              </div>
              <table className="admin-table">
                <tbody>
                  {m.units.map((u) => (
                    <tr key={u.slug}>
                      <td className="nowrap">
                        {u.kind === 'review' ? 'Révision' : `Unité ${u.number}`}
                      </td>
                      <td className="grow">
                        <Link href={`/admin/unites/${u.slug}`}>{u.title}</Link>
                        <div className="muted small">{u.slug}</div>
                      </td>
                      <td className="nowrap small">
                        {(['us', 'uk'] as const).map((acc) => {
                          const a = u.audio.find((x) => x.accent === acc);
                          const ok =
                            a?.hasFile && (a.status === 'aligned' || a.status === 'reviewed');
                          return (
                            <span key={acc} className={`chip ${ok ? 'chip-ok' : ''}`}>
                              {acc.toUpperCase()} {ok ? '✓' : a?.hasFile ? '…' : '—'}
                            </span>
                          );
                        })}
                      </td>
                      <td className="nowrap">
                        <span className={`pill ${u.status === 'published' ? 'pill-ok' : ''}`}>
                          {u.status === 'published' ? 'Publiée' : 'Brouillon'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
