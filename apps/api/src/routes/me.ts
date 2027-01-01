import { updateMeBodySchema } from '@speakloop/core';
import type { Db } from '@speakloop/db';
import type { FastifyPluginAsync } from 'fastify';
import type { Env } from '../env';
import { parseBody } from '../lib/errors';
import { toPublicUser } from '../lib/users';
import { requireUser } from '../plugins/auth';
import { clearSessionCookie } from './auth';

/** Profil de l'apprenant connecté (F-04) et suppression du compte. */
export const meRoutes: FastifyPluginAsync<{ db: Db; env: Pick<Env, 'COOKIE_SECURE'> }> = async (
  app,
  { db, env },
) => {
  app.get('/me', { preHandler: requireUser }, async (req) => toPublicUser(req.user!));

  app.patch('/me', { preHandler: requireUser }, async (req, reply) => {
    const body = parseBody(updateMeBodySchema, req.body, reply);
    if (!body) return;
    const user = await db.user.update({ where: { id: req.user!.id }, data: body });
    return toPublicUser(user);
  });

  /** Supprime le compte et, en cascade, sessions, progression et enregistrements. */
  app.delete('/me', { preHandler: requireUser }, async (req, reply) => {
    await db.user.delete({ where: { id: req.user!.id } });
    clearSessionCookie(reply, env.COOKIE_SECURE);
    return { ok: true };
  });
};
