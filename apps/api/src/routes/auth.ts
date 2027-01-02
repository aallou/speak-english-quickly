import {
  canRequestLoginCode,
  checkLoginCode,
  LOGIN_CODE,
  loginCodeExpiry,
  requestCodeBodySchema,
  SESSION_COOKIE,
  SESSION_TTL_DAYS,
  verifyCodeBodySchema,
  type VerifyCodeResponse,
} from '@speakloop/core';
import type { Db } from '@speakloop/db';
import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import type { Env } from '../env';
import {
  generateLoginCode,
  hashLoginCode,
  hashSessionToken,
  newSessionToken,
  safeEqualHex,
} from '../lib/crypto';
import { parseBody, sendError } from '../lib/errors';
import type { Mailer } from '../lib/mailer';
import { toPublicUser } from '../lib/users';
import { requireUser } from '../plugins/auth';

export interface AuthDeps {
  db: Db;
  mailer: Mailer;
  env: Pick<Env, 'AUTH_SECRET' | 'COOKIE_SECURE'>;
}

const SESSION_TTL_MS = SESSION_TTL_DAYS * 86_400_000;

export function setSessionCookie(reply: FastifyReply, token: string, secure: boolean) {
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export function clearSessionCookie(reply: FastifyReply, secure: boolean) {
  reply.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, secure, sameSite: 'lax' });
}

/** Connexion sans mot de passe par code à 6 chiffres envoyé par email (F-01, règle R-06b). */
export const authRoutes: FastifyPluginAsync<AuthDeps> = async (app, { db, mailer, env }) => {
  // Limite par adresse IP, en plus de la limite par email : freine les robots.
  const ipLimit = { rateLimit: { max: 20, timeWindow: '10 minutes' } };

  app.post('/auth/request-code', { config: ipLimit }, async (req, reply) => {
    const body = parseBody(requestCodeBodySchema, req.body, reply);
    if (!body) return;
    const now = new Date();
    const recent = await db.loginCode.findMany({
      where: { email: body.email, createdAt: { gt: new Date(now.getTime() - 3_600_000) } },
      select: { createdAt: true },
    });
    if (
      !canRequestLoginCode(
        recent.map((r) => r.createdAt),
        now,
      )
    ) {
      return sendError(
        reply,
        429,
        'too_many_requests',
        'Trop de codes demandés. Réessayez dans une heure.',
      );
    }
    const code = generateLoginCode();
    // Un seul code valable à la fois : les codes précédents sont annulés.
    await db.loginCode.updateMany({
      where: { email: body.email, usedAt: null },
      data: { usedAt: now },
    });
    await db.loginCode.create({
      data: {
        email: body.email,
        codeHash: hashLoginCode(env.AUTH_SECRET, body.email, code),
        expiresAt: loginCodeExpiry(now),
      },
    });
    const existing = await db.user.findUnique({
      where: { email: body.email },
      select: { locale: true },
    });
    const locale = body.locale ?? (existing?.locale === 'en' ? 'en' : 'fr');
    await mailer.sendLoginCode(body.email, code, locale);
    // Même réponse que le compte existe ou non : on ne révèle pas qui est inscrit.
    return reply.status(202).send({ ok: true });
  });

  app.post('/auth/verify-code', { config: ipLimit }, async (req, reply) => {
    const body = parseBody(verifyCodeBodySchema, req.body, reply);
    if (!body) return;
    const now = new Date();
    const loginCode = await db.loginCode.findFirst({
      where: { email: body.email },
      orderBy: { createdAt: 'desc' },
    });
    if (!loginCode) return sendError(reply, 400, 'invalid_code', 'Code incorrect');
    const check = checkLoginCode(loginCode, now);
    if (check === 'too_many_attempts') {
      return sendError(reply, 400, 'too_many_attempts', 'Trop d’essais. Demandez un nouveau code.');
    }
    if (check !== 'ok')
      return sendError(reply, 400, 'code_expired', 'Ce code a expiré. Demandez-en un nouveau.');

    const expected = hashLoginCode(env.AUTH_SECRET, body.email, body.code);
    if (!safeEqualHex(expected, loginCode.codeHash)) {
      const updated = await db.loginCode.update({
        where: { id: loginCode.id },
        data: { attempts: { increment: 1 } },
      });
      const attemptsLeft = Math.max(0, LOGIN_CODE.maxAttempts - updated.attempts);
      return sendError(
        reply,
        400,
        attemptsLeft ? 'invalid_code' : 'too_many_attempts',
        'Code incorrect',
        {
          attemptsLeft,
        },
      );
    }

    // Le code ne sert qu'une fois (condition sur usedAt : deux requêtes simultanées ne passent pas toutes les deux).
    const consumed = await db.loginCode.updateMany({
      where: { id: loginCode.id, usedAt: null },
      data: { usedAt: now },
    });
    if (consumed.count === 0)
      return sendError(reply, 400, 'code_expired', 'Ce code a déjà été utilisé.');

    const existing = await db.user.findUnique({ where: { email: body.email } });
    if (existing?.blockedAt)
      return sendError(reply, 403, 'account_blocked', 'Ce compte est bloqué. Contactez-nous.');
    const user =
      existing ??
      (await db.user.create({
        data: { email: body.email, emailVerifiedAt: now, locale: body.locale ?? 'fr' },
      }));

    const token = newSessionToken();
    await db.session.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(token),
        device: (req.headers['user-agent'] ?? '').slice(0, 200) || null,
        expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
      },
    });

    const response: VerifyCodeResponse = { user: toPublicUser(user), isNew: !existing };
    if (body.client === 'mobile') response.token = token;
    else setSessionCookie(reply, token, env.COOKIE_SECURE);
    return response;
  });

  app.post('/auth/logout', async (req, reply) => {
    if (req.sessionId)
      await db.session.update({ where: { id: req.sessionId }, data: { revokedAt: new Date() } });
    clearSessionCookie(reply, env.COOKIE_SECURE);
    return { ok: true };
  });

  /** Déconnecte tous les appareils de l'utilisateur, y compris celui-ci. */
  app.post('/auth/logout-all', { preHandler: requireUser }, async (req, reply) => {
    await db.session.updateMany({
      where: { userId: req.user!.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearSessionCookie(reply, env.COOKIE_SECURE);
    return { ok: true };
  });
};
