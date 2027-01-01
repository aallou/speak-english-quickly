import {
  computeUnitStatuses,
  hasLevelAccess,
  levelCodeSchema,
  MODULES_PER_LEVEL,
  nextUnitId,
  resolveFlags,
  type EntitlementState,
  type LevelCard,
  type LevelCode,
  type LevelDetail,
  type ProgressForStatus,
  type UnitForStatus,
} from '@speakloop/core';
import { levelCodeFromDb, levelCodeToDb, type Db } from '@speakloop/db';
import type { FastifyPluginAsync } from 'fastify';
import { sendError } from '../lib/errors';

/**
 * Catalogue (F-10, F-11). Accessible sans compte : un visiteur voit les unités gratuites
 * ouvertes et les autres verrouillées. Règles de statut dans packages/core/src/unit-status.ts.
 */
export const catalogRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  async function context(userId: string | undefined) {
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
    return { flagRows, rights, progress, recommended };
  }

  const loadLevels = () =>
    db.level.findMany({
      orderBy: { order: 'asc' },
      include: {
        modules: { orderBy: { number: 'asc' }, include: { units: { orderBy: { number: 'asc' } } } },
      },
    });
  type LevelRow = Awaited<ReturnType<typeof loadLevels>>[number];

  function build(level: LevelRow, ctx: Awaited<ReturnType<typeof context>>, now: Date) {
    const code = levelCodeFromDb(level.code);
    const flags = resolveFlags(ctx.flagRows, code);
    const units = level.modules.flatMap((m) =>
      m.units.map((u) => ({ ...u, module: m.number, level: code }) as UnitForStatus & typeof u),
    );
    const statuses = computeUnitStatuses(units, ctx.progress, ctx.rights, flags, now);
    const card: LevelCard = {
      code,
      order: level.order,
      modulesPlanned: MODULES_PER_LEVEL,
      modulesAvailable: level.modules.filter((m) => m.units.length > 0).length,
      unitsAvailable: units.length,
      completedUnits: [...statuses.values()].filter((s) => s === 'completed').length,
      hasAccess: hasLevelAccess(ctx.rights, code, now),
      recommended: ctx.recommended === code,
    };
    return { card, flags, statuses, units };
  }

  app.get('/levels', async (req): Promise<LevelCard[]> => {
    const ctx = await context(req.user?.id);
    const now = new Date();
    return (await loadLevels()).map((l) => build(l, ctx, now).card);
  });

  app.get<{ Params: { code: string } }>('/levels/:code', async (req, reply) => {
    const parsed = levelCodeSchema.safeParse(req.params.code.toUpperCase());
    if (!parsed.success) return sendError(reply, 404, 'not_found', 'Niveau inconnu');
    const code: LevelCode = parsed.data;
    const level = (await loadLevels()).find((l) => l.code === levelCodeToDb(code));
    if (!level) return sendError(reply, 404, 'not_found', 'Niveau inconnu');
    const ctx = await context(req.user?.id);
    const { card, flags, statuses, units } = build(level, ctx, new Date());
    const slugOf = new Map(units.map((u) => [u.id, u.slug]));
    const next = nextUnitId(statuses);
    const detail: LevelDetail = {
      ...card,
      unitOrder: flags.unitOrder,
      modules: level.modules.map((m) => ({
        number: m.number,
        title: m.titleFr,
        units: m.units.map((u) => ({
          slug: u.slug,
          number: u.number,
          kind: u.kind,
          title: u.title,
          themeFr: u.themeFr,
          wordCount: u.wordCount,
          isFree: u.isFree,
          status: statuses.get(u.id)!,
        })),
      })),
      nextUnitSlug: next ? slugOf.get(next)! : null,
    };
    return detail;
  });
};
