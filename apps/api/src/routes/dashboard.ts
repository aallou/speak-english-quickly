import {
  computeStreak,
  guestProgressSchema,
  isDailyGoalMet,
  isTextUnlocked,
  lastDays,
  localDay,
  MARKS_TO_MASTER,
  mergeUnitProgress,
  nextStepOf,
  nextUnitId,
  UNIT_STEPS,
  type Dashboard,
  type LevelCode,
  type UnitStep,
} from '@speakloop/core';
import { levelCodeFromDb, type Db } from '@speakloop/db';
import type { FastifyPluginAsync } from 'fastify';
import { dayDate, recordStep } from '../lib/activity';
import { parseBody } from '../lib/errors';
import { learnerContext, levelStatuses } from '../lib/learner';
import { requireUser } from '../plugins/auth';

/** Une minute de pratique est comptée au plus une fois toutes les 50 secondes. */
const PING_MIN_INTERVAL_MS = 50_000;

/** Tableau de bord (F-40, F-41), temps de pratique et fusion de la progression invité (F-42). */
export const dashboardRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.get('/dashboard', { preHandler: requireUser }, async (req): Promise<Dashboard> => {
    const user = req.user!;
    const full = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    const now = new Date();
    const today = localDay(now, full.timeZone);
    const week = lastDays(today, 7);
    const [activity, mastered, levels, ctx] = await Promise.all([
      db.dailyActivity.findMany({
        where: { userId: user.id },
        orderBy: { date: 'desc' },
        take: 400,
      }),
      db.wordMark.count({ where: { userId: user.id, marks: { gte: MARKS_TO_MASTER } } }),
      db.level.findMany({ orderBy: { order: 'asc' } }),
      learnerContext(db, user.id),
    ]);
    const byDay = new Map(activity.map((a) => [a.date.toISOString().slice(0, 10), a]));
    const activeDays = activity
      .filter((a) => a.stepsDone > 0)
      .map((a) => a.date.toISOString().slice(0, 10));
    const todayRow = byDay.get(today);

    // Avancement par niveau : niveaux commencés et niveau conseillé.
    const recommended = ctx.recommended;
    const levelRows: Dashboard['levels'] = [];
    const nextByLevel = new Map<LevelCode, string | null>();
    for (const l of levels) {
      const code = levelCodeFromDb(l.code);
      const { statuses } = await levelStatuses(db, code, l.id, ctx, now);
      if (statuses.size === 0) continue;
      const values = [...statuses.values()];
      const completed = values.filter((s) => s === 'completed').length;
      const started = values.some((s) => s === 'completed' || s === 'in_progress');
      nextByLevel.set(code, nextUnitId(statuses));
      if (started || recommended === code) {
        levelRows.push({
          code,
          completed,
          available: statuses.size,
          recommended: recommended === code,
        });
      }
    }

    // Unité à reprendre : la dernière touchée et pas terminée ; sinon la prochaine du niveau conseillé.
    const lastTouched = await db.unitProgress.findFirst({
      where: { userId: user.id, completedAt: null },
      orderBy: { updatedAt: 'desc' },
      include: { unit: { include: { module: { include: { level: true } } } } },
    });
    let cont: Dashboard['continue'] = null;
    const describe = async (unitId: string, stepsDone: UnitStep[], started: boolean) => {
      const u = await db.unit.findUniqueOrThrow({
        where: { id: unitId },
        include: { module: { include: { level: true } } },
      });
      return {
        slug: u.slug,
        title: u.title,
        level: levelCodeFromDb(u.module.level.code),
        module: u.module.number,
        number: u.number,
        kind: u.kind,
        started,
        nextStep: nextStepOf(stepsDone, UNIT_STEPS) as UnitStep | null,
      };
    };
    if (lastTouched) {
      cont = await describe(lastTouched.unitId, lastTouched.stepsDone, true);
    } else {
      const order = [recommended, ...levelRows.map((l) => l.code), ...nextByLevel.keys()].filter(
        (c): c is LevelCode => !!c,
      );
      const next = order.map((c) => nextByLevel.get(c)).find((id) => !!id);
      if (next) cont = await describe(next, [], false);
    }

    const minutesToday = todayRow?.minutes ?? 0;
    return {
      name: full.name,
      streak: computeStreak(activeDays, today),
      today: {
        day: today,
        minutes: minutesToday,
        goal: full.dailyGoalMin,
        goalMet: isDailyGoalMet(minutesToday, full.dailyGoalMin),
        steps: todayRow?.stepsDone ?? 0,
      },
      week: week.map((day) => ({
        day,
        minutes: byDay.get(day)?.minutes ?? 0,
        active: (byDay.get(day)?.stepsDone ?? 0) > 0,
      })),
      continue: cont,
      levels: levelRows,
      wordsMastered: mastered,
      unitsCompleted: await db.unitProgress.count({
        where: { userId: user.id, completedAt: { not: null } },
      }),
      placementLevel: full.placementLevel ? levelCodeFromDb(full.placementLevel) : null,
    };
  });

  /** Signal envoyé chaque minute par une page d'unité ouverte et utilisée : +1 minute de pratique. */
  app.post('/activity/ping', { preHandler: requireUser }, async (req) => {
    const userId = req.user!.id;
    const full = await db.user.findUniqueOrThrow({ where: { id: userId } });
    const now = new Date();
    const date = dayDate(localDay(now, full.timeZone));
    const row = await db.dailyActivity.findUnique({ where: { userId_date: { userId, date } } });
    if (row?.lastPingAt && now.getTime() - row.lastPingAt.getTime() < PING_MIN_INTERVAL_MS) {
      return { minutes: row.minutes, counted: false };
    }
    const saved = await db.dailyActivity.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, minutes: 1, lastPingAt: now },
      update: { minutes: { increment: 1 }, lastPingAt: now },
    });
    return { minutes: saved.minutes, counted: true };
  });

  /** Fusionne la progression faite en invité dans le compte, sans jamais la faire reculer (F-42). */
  app.post('/progress/merge', { preHandler: requireUser }, async (req, reply) => {
    const body = parseBody(guestProgressSchema, req.body, reply);
    if (!body) return;
    const userId = req.user!.id;
    const ctx = await learnerContext(db, userId);
    let units = 0;
    for (const g of body.units) {
      const unit = await db.unit.findUnique({
        where: { slug: g.slug },
        include: { module: { include: { level: true } } },
      });
      if (!unit) continue;
      // Un invité n'a accès qu'aux unités gratuites : on ne fusionne que celles-là.
      if (!unit.isFree) continue;
      const code = levelCodeFromDb(unit.module.level.code);
      const { flags } = await levelStatuses(db, code, unit.module.levelId, ctx);
      const current = await db.unitProgress.findUnique({
        where: { userId_unitId: { userId, unitId: unit.id } },
      });
      const merged = mergeUnitProgress(current, g);
      const stepsDone = merged.stepsDone.filter((s): s is UnitStep =>
        (UNIT_STEPS as readonly string[]).includes(s),
      );
      const textUnlocked = isTextUnlocked(merged.listenCount, flags);
      // Même règle que POST /listens : l'étape Écouter est faite dès que le texte se débloque.
      if (textUnlocked && !stepsDone.includes('listen')) stepsDone.unshift('listen');
      await db.unitProgress.upsert({
        where: { userId_unitId: { userId, unitId: unit.id } },
        create: {
          userId,
          unitId: unit.id,
          listenCount: merged.listenCount,
          stepsDone,
          textUnlocked,
        },
        update: { listenCount: merged.listenCount, stepsDone, textUnlocked },
      });
      units++;
    }
    let marks = 0;
    for (const m of body.marks) {
      const item = await db.vocabularyItem.findUnique({
        where: { id: m.vocabularyItemId },
        select: { id: true, unit: { select: { isFree: true } } },
      });
      if (!item?.unit.isFree) continue;
      const current = await db.wordMark.findUnique({
        where: { userId_vocabularyItemId: { userId, vocabularyItemId: item.id } },
      });
      const value = Math.max(current?.marks ?? 0, m.marks);
      await db.wordMark.upsert({
        where: { userId_vocabularyItemId: { userId, vocabularyItemId: item.id } },
        create: { userId, vocabularyItemId: item.id, marks: value },
        update: { marks: value },
      });
      marks++;
    }
    // Les étapes faites en invité comptent pour la série du jour.
    if (units > 0) await recordStep(db, userId);
    return { units, marks };
  });
};
