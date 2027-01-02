import {
  checkActivationCode,
  entitlementExpiry,
  normalizeActivationCode,
  redeemBodySchema,
  type EntitlementInfo,
} from '@speakloop/core';
import { levelCodeFromDb, type Db, type Entitlement, type Offer } from '@speakloop/db';
import type { FastifyPluginAsync } from 'fastify';
import { parseBody, sendError } from '../lib/errors';
import { requireUser } from '../plugins/auth';

export function toEntitlementInfo(
  e: Entitlement & { offer: Offer },
  now = new Date(),
): EntitlementInfo {
  return {
    id: e.id,
    offerName: e.offer.name,
    levels: e.offer.levelCodes.map(levelCodeFromDb),
    grantedAt: e.grantedAt.toISOString(),
    expiresAt: e.expiresAt?.toISOString() ?? null,
    active: !e.expiresAt || e.expiresAt > now,
  };
}

/** Codes d'activation (F-51, R-05) et droits de l'apprenant. */
export const activationRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  // 10 essais par adresse IP et par 10 minutes : avec ≈ 37 bits par code, impossible à deviner.
  const limit = { rateLimit: { max: 10, timeWindow: '10 minutes' } };

  app.post('/activation/redeem', { preHandler: requireUser, config: limit }, async (req, reply) => {
    const body = parseBody(redeemBodySchema, req.body, reply);
    if (!body) return;
    const code = normalizeActivationCode(body.code);
    const userId = req.user!.id;
    const now = new Date();

    const result = await db.$transaction(async (tx) => {
      const row = await tx.activationCode.findUnique({ where: { code }, include: { offer: true } });
      const check = checkActivationCode(row, now);
      if (check !== 'ok') return { check } as const;
      // Usage unique même en cas de double clic : seule la première mise à jour trouve le code libre.
      const taken = await tx.activationCode.updateMany({
        where: { code, redeemedAt: null, revokedAt: null },
        data: { redeemedAt: now, redeemedBy: userId },
      });
      if (taken.count !== 1) {
        const fresh = await tx.activationCode.findUnique({ where: { code } });
        return { check: fresh?.revokedAt ? 'revoked' : 'already_used' } as const;
      }
      const entitlement = await tx.entitlement.create({
        data: {
          userId,
          offerId: row!.offerId,
          source: 'code',
          activationCodeId: code,
          grantedAt: now,
          expiresAt: entitlementExpiry(now, row!.offer.durationDays),
        },
        include: { offer: true },
      });
      return { check: 'ok', entitlement } as const;
    });

    if (result.check === 'unknown')
      return sendError(reply, 404, 'activation_unknown', "Ce code d'activation n'existe pas.");
    if (result.check === 'already_used')
      return sendError(reply, 409, 'activation_used', 'Ce code a déjà été utilisé.');
    if (result.check === 'expired')
      return sendError(reply, 410, 'activation_expired', "Ce code n'est plus valable.");
    if (result.check === 'revoked')
      return sendError(reply, 410, 'activation_revoked', 'Ce code a été désactivé.');
    const { entitlement } = result;
    if (!entitlement) return sendError(reply, 500, 'internal', 'Erreur interne.');
    req.log.info({ userId, offerId: entitlement.offerId }, 'code activé');
    return { entitlement: toEntitlementInfo(entitlement, now) };
  });

  app.get('/me/entitlements', { preHandler: requireUser }, async (req) => {
    const rows = await db.entitlement.findMany({
      where: { userId: req.user!.id },
      include: { offer: true },
      orderBy: { grantedAt: 'desc' },
    });
    return { entitlements: rows.map((e) => toEntitlementInfo(e)) };
  });
};
