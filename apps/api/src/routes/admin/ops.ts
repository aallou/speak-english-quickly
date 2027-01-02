import {
  activationStatus,
  ADMIN_CODES_PAGE_SIZE,
  adminCodesQuerySchema,
  adminPlacementQuestionSchema,
  createBatchBodySchema,
  DEFAULT_FLAGS,
  entitlementExpiry,
  grantBodySchema,
  normalizeActivationCode,
  revokeCodesBodySchema,
  setFlagBodySchema,
  updateUserBodySchema,
  type AdminFlags,
  type AdminOffers,
  type AdminUserDetail,
} from '@speakloop/core';
import {
  createCodeBatch,
  exportBatchCsv,
  levelCodeFromDb,
  levelCodeToDb,
  revokeCodes,
  type Prisma,
  type Db,
} from '@speakloop/db';
import type { FastifyPluginAsync } from 'fastify';
import { parseBody, sendError } from '../../lib/errors';
import { requireAdmin } from '../../plugins/auth';

/**
 * Back-office, exploitation : banque du test de positionnement (F-60), codes d'activation
 * (F-62), utilisateurs (F-63) et paramètres activables (F-66).
 */
export const adminOpsRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.addHook('preHandler', requireAdmin);

  // ─── Test de positionnement ───────────────────────────────

  const toQuestion = (q: Awaited<ReturnType<typeof db.placementQuestion.findFirstOrThrow>>) => ({
    id: q.id,
    skill: q.skill,
    level: levelCodeFromDb(q.level),
    prompt: q.prompt,
    transcript: q.transcript,
    choices: q.choices,
    answer: q.answer,
    active: q.active,
  });

  app.get('/admin/placement-questions', async () => {
    const rows = await db.placementQuestion.findMany({
      orderBy: [{ level: 'asc' }, { id: 'asc' }],
    });
    return { questions: rows.map(toQuestion) };
  });

  app.put<{ Params: { id: string } }>('/admin/placement-questions/:id', async (req, reply) => {
    const body = parseBody(
      adminPlacementQuestionSchema.refine((q) => q.answer < q.choices.length, {
        message: 'La bonne réponse doit être un des choix',
      }),
      { ...(req.body as object), id: req.params.id },
      reply,
    );
    if (!body) return;
    if (body.skill === 'listening' && !body.transcript)
      return sendError(reply, 400, 'invalid_body', 'Une question d’écoute a une transcription');
    const data = { ...body, level: levelCodeToDb(body.level) };
    const q = await db.placementQuestion.upsert({
      where: { id: body.id },
      create: data,
      update: data,
    });
    return toQuestion(q);
  });

  // ─── Offres et codes ──────────────────────────────────────

  app.get('/admin/offers', async (): Promise<AdminOffers> => {
    const offers = await db.offer.findMany({ orderBy: { createdAt: 'desc' } });
    const stats = await db.activationCode.groupBy({
      by: ['offerId', 'batchId'],
      _count: { _all: true, redeemedAt: true, revokedAt: true },
      _min: { createdAt: true, expiresAt: true },
    });
    const rights = await db.entitlement.findMany({
      where: {
        activationCodeId: { not: null },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { activationCode: { select: { batchId: true } } },
    });
    const activeAccess = new Map<string, number>();
    for (const { activationCode } of rights) {
      const id = activationCode!.batchId;
      activeAccess.set(id, (activeAccess.get(id) ?? 0) + 1);
    }
    return {
      offers: offers.map((o) => ({
        id: o.id,
        name: o.name,
        levels: o.levelCodes.map(levelCodeFromDb),
        durationDays: o.durationDays,
        batches: stats
          .filter((s) => s.offerId === o.id)
          .sort((a, b) => +b._min.createdAt! - +a._min.createdAt!)
          .map((s) => ({
            batchId: s.batchId,
            createdAt: s._min.createdAt!.toISOString(),
            total: s._count._all,
            redeemed: s._count.redeemedAt,
            revoked: s._count.revokedAt,
            activeAccess: activeAccess.get(s.batchId) ?? 0,
            expiresAt: s._min.expiresAt?.toISOString() ?? null,
          })),
      })),
    };
  });

  app.post('/admin/code-batches', async (req, reply) => {
    const body = parseBody(createBatchBodySchema, req.body, reply);
    if (!body) return;
    const batch = await createCodeBatch(db, {
      offerId: body.offerId,
      offer: body.offer,
      count: body.count,
      expiresAt: body.expiresAt ? new Date(`${body.expiresAt}T23:59:59Z`) : null,
    });
    req.log.info({ batchId: batch.batchId, count: batch.codes.length }, 'lot de codes créé');
    return reply
      .status(201)
      .send({ batchId: batch.batchId, offerId: batch.offerId, count: batch.codes.length });
  });

  app.get<{ Params: { batchId: string } }>(
    '/admin/code-batches/:batchId/csv',
    async (req, reply) => {
      const csv = await exportBatchCsv(db, req.params.batchId);
      if (csv.split('\n').length <= 2) return sendError(reply, 404, 'not_found', 'Lot inconnu');
      return reply
        .header('content-type', 'text/csv; charset=utf-8')
        .header('content-disposition', `attachment; filename="${req.params.batchId}.csv"`)
        .send(csv);
    },
  );

  /** Codes générés : état, et qui les a utilisés. Filtres combinables, 50 par page. */
  app.get('/admin/codes', async (req, reply) => {
    const query = parseBody(adminCodesQuerySchema, req.query, reply);
    if (!query) return;
    const now = new Date();
    const inForce = { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
    const and: Prisma.ActivationCodeWhereInput[] = [];
    if (query.batchId) and.push({ batchId: query.batchId });
    if (query.status === 'used') and.push({ redeemedAt: { not: null } });
    if (query.status === 'revoked') and.push({ revokedAt: { not: null } });
    if (query.status === 'available') and.push({ redeemedAt: null, revokedAt: null }, inForce);
    if (query.status === 'expired')
      and.push({ redeemedAt: null, revokedAt: null, expiresAt: { lte: now } });
    if (query.q) {
      const contains = { contains: query.q, mode: 'insensitive' } as const;
      and.push({
        OR: [
          { code: { contains: normalizeActivationCode(query.q) } },
          { user: { OR: [{ email: contains }, { name: contains }] } },
        ],
      });
    }
    const where = { AND: and };
    const [total, rows] = await Promise.all([
      db.activationCode.count({ where }),
      db.activationCode.findMany({
        where,
        include: {
          offer: true,
          user: { select: { id: true, email: true, name: true } },
          entitlement: { select: { expiresAt: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { code: 'asc' }],
        skip: (query.page - 1) * ADMIN_CODES_PAGE_SIZE,
        take: ADMIN_CODES_PAGE_SIZE,
      }),
    ]);
    return {
      total,
      codes: rows.map((r) => ({
        code: r.code,
        batchId: r.batchId,
        offerName: r.offer.name,
        levels: r.offer.levelCodes.map(levelCodeFromDb),
        status: activationStatus(r, now),
        createdAt: r.createdAt.toISOString(),
        expiresAt: r.expiresAt?.toISOString() ?? null,
        redeemedAt: r.redeemedAt?.toISOString() ?? null,
        revokedAt: r.revokedAt?.toISOString() ?? null,
        user: r.user,
        accessActive:
          !!r.entitlement && (!r.entitlement.expiresAt || r.entitlement.expiresAt > now),
      })),
    };
  });

  /** Révoque une sélection de codes ou un lot, avec ou sans retrait des accès déjà ouverts. */
  app.post('/admin/codes/revoke', async (req, reply) => {
    const body = parseBody(revokeCodesBodySchema, req.body, reply);
    if (!body) return;
    const result = await revokeCodes(db, body);
    req.log.info(
      {
        admin: req.user!.id,
        batchId: body.batchId,
        codes: body.codes?.length,
        removeAccess: body.removeAccess,
        ...result,
      },
      'codes révoqués',
    );
    return result;
  });

  // ─── Utilisateurs ─────────────────────────────────────────

  app.get<{ Querystring: { q?: string } }>('/admin/users', async (req) => {
    const q = (req.query.q ?? '').trim();
    const now = new Date();
    const users = await db.user.findMany({
      where: q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' } },
              { name: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        entitlements: { where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } },
        _count: { select: { unitProgress: { where: { completedAt: { not: null } } } } },
      },
    });
    return {
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        blocked: !!u.blockedAt,
        createdAt: u.createdAt.toISOString(),
        activeRights: u.entitlements.length,
        unitsCompleted: u._count.unitProgress,
      })),
    };
  });

  async function userDetail(id: string): Promise<AdminUserDetail | null> {
    const now = new Date();
    const u = await db.user.findUnique({
      where: { id },
      include: {
        entitlements: { include: { offer: true }, orderBy: { grantedAt: 'desc' } },
        dailyActivity: { orderBy: { date: 'desc' }, take: 1 },
        _count: { select: { unitProgress: { where: { completedAt: { not: null } } } } },
      },
    });
    if (!u) return null;
    const entitlements = u.entitlements.map((e) => ({
      id: e.id,
      offerName: e.offer.name,
      levels: e.offer.levelCodes.map(levelCodeFromDb),
      source: e.source,
      code: e.activationCodeId,
      grantedAt: e.grantedAt.toISOString(),
      expiresAt: e.expiresAt?.toISOString() ?? null,
      active: !e.expiresAt || e.expiresAt > now,
    }));
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      blocked: !!u.blockedAt,
      createdAt: u.createdAt.toISOString(),
      activeRights: entitlements.filter((e) => e.active).length,
      unitsCompleted: u._count.unitProgress,
      placementLevel: u.placementLevel ? levelCodeFromDb(u.placementLevel) : null,
      lastActiveDay: u.dailyActivity[0]?.date.toISOString().slice(0, 10) ?? null,
      entitlements,
    };
  }

  app.get<{ Params: { id: string } }>('/admin/users/:id', async (req, reply) => {
    const d = await userDetail(req.params.id);
    return d ?? sendError(reply, 404, 'not_found', 'Utilisateur inconnu');
  });

  /** Bloquer / débloquer, changer le rôle. Bloquer ferme aussi toutes ses sessions. */
  app.patch<{ Params: { id: string } }>('/admin/users/:id', async (req, reply) => {
    const body = parseBody(updateUserBodySchema, req.body, reply);
    if (!body) return;
    if (req.params.id === req.user!.id && (body.blocked || body.role === 'learner'))
      return sendError(reply, 400, 'invalid_body', 'Impossible sur votre propre compte');
    const exists = await db.user.findUnique({ where: { id: req.params.id } });
    if (!exists) return sendError(reply, 404, 'not_found', 'Utilisateur inconnu');
    await db.user.update({
      where: { id: req.params.id },
      data: {
        ...(body.role && { role: body.role }),
        ...(body.blocked !== undefined && { blockedAt: body.blocked ? new Date() : null }),
      },
    });
    if (body.blocked) {
      await db.session.updateMany({
        where: { userId: req.params.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    req.log.info({ target: req.params.id, ...body }, 'utilisateur modifié');
    return userDetail(req.params.id);
  });

  /** Accorde un droit à la main (geste commercial, support). */
  app.post<{ Params: { id: string } }>('/admin/users/:id/entitlements', async (req, reply) => {
    const body = parseBody(grantBodySchema, req.body, reply);
    if (!body) return;
    const offer = await db.offer.findUnique({ where: { id: body.offerId } });
    if (!offer) return sendError(reply, 404, 'not_found', 'Offre inconnue');
    if (!(await db.user.findUnique({ where: { id: req.params.id } })))
      return sendError(reply, 404, 'not_found', 'Utilisateur inconnu');
    const now = new Date();
    await db.entitlement.create({
      data: {
        userId: req.params.id,
        offerId: offer.id,
        source: 'manual',
        grantedAt: now,
        expiresAt: entitlementExpiry(
          now,
          body.durationDays === undefined ? offer.durationDays : body.durationDays,
        ),
      },
    });
    req.log.info({ target: req.params.id, offerId: offer.id }, 'droit accordé');
    return reply.status(201).send(await userDetail(req.params.id));
  });

  /** Retire un droit : il expire maintenant (l'historique est gardé). */
  app.delete<{ Params: { id: string } }>('/admin/entitlements/:id', async (req, reply) => {
    const e = await db.entitlement.findUnique({ where: { id: req.params.id } });
    if (!e) return sendError(reply, 404, 'not_found', 'Droit inconnu');
    await db.entitlement.update({ where: { id: e.id }, data: { expiresAt: new Date() } });
    req.log.info({ entitlementId: e.id }, 'droit retiré');
    return userDetail(e.userId);
  });

  // ─── Paramètres activables ────────────────────────────────

  app.get('/admin/flags', async (): Promise<AdminFlags> => {
    const rows = await db.featureFlag.findMany({ orderBy: [{ key: 'asc' }, { scopeId: 'asc' }] });
    return {
      defaults: DEFAULT_FLAGS,
      rows: rows.map((r) => ({
        key: r.key,
        scope: r.scope,
        level: r.scope === 'level' ? (r.scopeId as AdminFlags['rows'][number]['level']) : null,
        value: r.value,
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  });

  /** Modifie un réglage, global ou pour un niveau, sans redéployer ; null = revenir à l'héritage. */
  app.put('/admin/flags', async (req, reply) => {
    const body = parseBody(setFlagBodySchema, req.body, reply);
    if (!body) return;
    const scope = body.level ? 'level' : 'global';
    const scopeId = body.level ?? '';
    const where = { key_scope_scopeId: { key: body.key, scope, scopeId } } as const;
    if (body.value === null) {
      await db.featureFlag.deleteMany({ where: { key: body.key, scope, scopeId } });
    } else {
      const value = body.value as Prisma.InputJsonValue;
      await db.featureFlag.upsert({
        where,
        create: { key: body.key, scope, scopeId, value },
        update: { value },
      });
    }
    req.log.info({ key: body.key, level: body.level, value: body.value }, 'paramètre modifié');
    return { ok: true };
  });
};
