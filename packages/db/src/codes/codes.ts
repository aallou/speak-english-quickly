import { randomBytes } from 'node:crypto';
import { formatActivationCode, type LevelCode as CoreLevelCode } from '@speakloop/core';
import type { Db } from '../client';
import { levelCodeFromDb, levelCodeToDb } from '../level-code';

export interface CodeBatchInput {
  /** Offre existante, ou à créer avec `offer`. */
  offerId?: string;
  offer?: { name: string; levels: CoreLevelCode[]; durationDays?: number | null };
  count: number;
  /** Date limite pour saisir le code (null = sans limite). */
  expiresAt?: Date | null;
}

export interface CodeBatch {
  batchId: string;
  offerId: string;
  codes: string[];
}

/**
 * Crée un lot de codes d'activation à usage unique (R-05, F-62). Sert au script
 * `pnpm codes:create` et servira au back-office.
 */
export async function createCodeBatch(db: Db, input: CodeBatchInput): Promise<CodeBatch> {
  if (input.count < 1 || input.count > 5000) throw new Error('count doit être entre 1 et 5000');
  const offer = input.offerId
    ? await db.offer.findUniqueOrThrow({ where: { id: input.offerId } })
    : await db.offer.create({
        data: {
          name: input.offer!.name,
          levelCodes: input.offer!.levels.map(levelCodeToDb),
          durationDays: input.offer!.durationDays ?? null,
        },
      });
  const levels = offer.levelCodes.map(levelCodeFromDb);
  const batchId = `lot-${new Date().toISOString().slice(0, 10)}-${randomBytes(3).toString('hex')}`;
  const codes = new Set<string>();
  while (codes.size < input.count) codes.add(formatActivationCode(levels, randomBytes(8)));
  const list = [...codes];
  // skipDuplicates : une collision avec un code d'un autre lot est improbable ; on complète si besoin.
  let created = (
    await db.activationCode.createMany({
      data: list.map((code) => ({
        code,
        offerId: offer.id,
        batchId,
        expiresAt: input.expiresAt ?? null,
      })),
      skipDuplicates: true,
    })
  ).count;
  while (created < input.count) {
    const code = formatActivationCode(levels, randomBytes(8));
    const r = await db.activationCode.createMany({
      data: [{ code, offerId: offer.id, batchId, expiresAt: input.expiresAt ?? null }],
      skipDuplicates: true,
    });
    created += r.count;
  }
  const stored = await db.activationCode.findMany({
    where: { batchId },
    select: { code: true },
    orderBy: { createdAt: 'asc' },
  });
  return { batchId, offerId: offer.id, codes: stored.map((c) => c.code) };
}

/**
 * Révoque des codes : ils ne peuvent plus être saisis. Avec `removeAccess`, les droits déjà
 * ouverts par ces codes expirent maintenant (l'historique et la progression sont gardés).
 */
export async function revokeCodes(
  db: Db,
  input: { codes?: string[]; batchId?: string; removeAccess: boolean },
  now = new Date(),
): Promise<{ revoked: number; accessRemoved: number }> {
  if (!input.codes === !input.batchId) throw new Error('Indiquer des codes ou un lot');
  const target = input.codes ? { code: { in: input.codes } } : { batchId: input.batchId! };
  return db.$transaction(async (tx) => {
    // Les codes d'abord : une activation en cours au même moment se termine avant le retrait des droits.
    const codes = await tx.activationCode.updateMany({
      where: { ...target, revokedAt: null },
      data: { revokedAt: now },
    });
    if (!input.removeAccess) return { revoked: codes.count, accessRemoved: 0 };
    const rights = await tx.entitlement.updateMany({
      where: { activationCode: target, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      data: { expiresAt: now },
    });
    return { revoked: codes.count, accessRemoved: rights.count };
  });
}

/** Export CSV d'un lot : code, offre, expiration, utilisation, révocation. */
export async function exportBatchCsv(db: Db, batchId: string): Promise<string> {
  const rows = await db.activationCode.findMany({
    where: { batchId },
    include: { offer: true, user: { select: { email: true } } },
    orderBy: { code: 'asc' },
  });
  const esc = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = ['code,offre,expire_le,utilise_le,utilise_par,revoque_le'];
  for (const r of rows) {
    lines.push(
      [
        r.code,
        esc(r.offer.name),
        r.expiresAt?.toISOString().slice(0, 10) ?? '',
        r.redeemedAt?.toISOString() ?? '',
        r.user?.email ?? '',
        r.revokedAt?.toISOString() ?? '',
      ].join(','),
    );
  }
  return lines.join('\n') + '\n';
}
