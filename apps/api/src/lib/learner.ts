import {
  computeUnitStatuses,
  resolveFlags,
  type EntitlementState,
  type FeatureFlags,
  type LevelCode,
  type ProgressForStatus,
  type UnitForStatus,
  type UnitStatus,
} from '@speakloop/core';
import { levelCodeFromDb, type Db } from '@speakloop/db';

/** Ce qu'il faut savoir d'un apprenant (ou d'un visiteur) pour calculer les statuts des unités. */
export async function learnerContext(db: Db, userId: string | undefined) {
  const [flagRows, entitlements, progressRows, user] = await Promise.all([
    db.featureFlag.findMany(),
    userId
      ? db.entitlement.findMany({ where: { userId }, include: { offer: true } })
      : Promise.resolve([]),
    userId ? db.unitProgress.findMany({ where: { userId } }) : Promise.resolve([]),
    userId ? db.user.findUnique({ where: { id: userId } }) : Promise.resolve(null),
  ]);
  const rights: EntitlementState[] = entitlements.map((e) => ({
    levelCodes: e.offer.levelCodes.map(levelCodeFromDb),
    expiresAt: e.expiresAt,
  }));
  const progress = new Map<string, ProgressForStatus>(progressRows.map((p) => [p.unitId, p]));
  const recommended = user?.placementLevel ? levelCodeFromDb(user.placementLevel) : null;
  return { flagRows, rights, progress, recommended, user };
}
export type LearnerContext = Awaited<ReturnType<typeof learnerContext>>;

/**
 * Unités visibles : publiées seulement (F-65). Un admin voit aussi les brouillons,
 * pour les prévisualiser dans l'application telle que les apprenants la verront.
 */
export function visibleUnits(ctx: Pick<LearnerContext, 'user'>): { status?: 'published' } {
  return ctx.user?.role === 'admin' ? {} : { status: 'published' };
}

/** Statuts de toutes les unités d'un niveau, avec les flags de ce niveau. */
export async function levelStatuses(
  db: Db,
  levelCode: LevelCode,
  dbLevelId: string,
  ctx: LearnerContext,
  now = new Date(),
): Promise<{ flags: FeatureFlags; statuses: Map<string, UnitStatus> }> {
  const flags = resolveFlags(ctx.flagRows, levelCode);
  const units = await db.unit.findMany({
    where: { module: { levelId: dbLevelId }, ...visibleUnits(ctx) },
    select: { id: true, number: true, module: { select: { number: true } } },
  });
  const refs: UnitForStatus[] = units.map((u) => ({
    id: u.id,
    number: u.number,
    module: u.module.number,
    level: levelCode,
  }));
  return { flags, statuses: computeUnitStatuses(refs, ctx.progress, ctx.rights, flags, now) };
}
