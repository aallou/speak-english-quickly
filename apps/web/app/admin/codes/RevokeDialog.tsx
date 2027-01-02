'use client';

import { useEffect, useRef, useState } from 'react';
import { browserApi, errorMessage } from '../../lib/api';

/** Ce qui va être révoqué : des codes choisis un par un, ou un lot entier. */
export interface RevokeTarget {
  codes?: string[];
  batchId?: string;
  /** Codes encore à révoquer. */
  total: number;
  /** Accès en cours ouverts par ces codes : la question de leur retrait se pose. */
  used: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Confirmation d'une révocation ; l'accès des personnes concernées est un choix explicite. */
export function RevokeDialog({
  target,
  onClose,
  onDone,
}: {
  target: RevokeTarget;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [removeAccess, setRemoveAccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  // Codes déjà révoqués dont l'accès court encore : il ne reste que l'accès à retirer.
  const accessOnly = target.total === 0;

  async function confirm() {
    setBusy(true);
    setErr(null);
    try {
      const r = await browserApi.admin.revokeCodes({
        ...(target.batchId ? { batchId: target.batchId } : { codes: target.codes }),
        removeAccess,
      });
      onDone(
        `${plural(r.revoked, 'code révoqué', 'codes révoqués')}, ` +
          `${plural(r.accessRemoved, 'accès retiré', 'accès retirés')}.`,
      );
    } catch (e) {
      setErr(errorMessage(e, 'fr'));
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="revoke card stack"
      aria-labelledby="revoke-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id="revoke-title">
        {accessOnly
          ? 'Retirer l’accès ?'
          : target.batchId
            ? `Révoquer le lot (${plural(target.total, 'code', 'codes')}) ?`
            : target.codes?.length === 1
              ? `Révoquer ${target.codes[0]} ?`
              : `Révoquer ${plural(target.total, 'code', 'codes')} ?`}
      </h2>
      {!accessOnly && (
        <p>Un code révoqué ne peut plus être utilisé. Cette action est définitive.</p>
      )}
      {target.used > 0 && (
        <>
          <p>
            {plural(target.used, 'accès en cours vient', 'accès en cours viennent')} de ces codes.
            Par défaut, ces personnes gardent leur accès.
          </p>
          <label className="check-line">
            <input
              type="checkbox"
              checked={removeAccess}
              onChange={(e) => setRemoveAccess(e.target.checked)}
            />
            Retirer aussi l’accès de ces personnes (leur progression est conservée)
          </label>
        </>
      )}
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <div className="row">
        <button
          className="button danger small"
          disabled={busy || (accessOnly && !removeAccess)}
          onClick={() => void confirm()}
        >
          {accessOnly ? 'Retirer l’accès' : 'Révoquer'}
        </button>
        <button className="button secondary small" disabled={busy} onClick={onClose}>
          Annuler
        </button>
      </div>
    </dialog>
  );
}
