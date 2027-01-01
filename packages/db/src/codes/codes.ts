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

/** Export CSV d'un lot : code, offre, expiration, utilisation. */
export async function exportBatchCsv(db: Db, batchId: string): Promise<string> {
  const rows = await db.activationCode.findMany({
    where: { batchId },
    include: { offer: true, user: { select: { email: true } } },
    orderBy: { code: 'asc' },
  });
  const esc = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = ['code,offre,expire_le,utilise_le,utilise_par'];
  for (const r of rows) {
    lines.push(
      [
        r.code,
        esc(r.offer.name),
        r.expiresAt?.toISOString().slice(0, 10) ?? '',
        r.redeemedAt?.toISOString() ?? '',
        r.user?.email ?? '',
      ].join(','),
    );
  }
  return lines.join('\n') + '\n';
}
