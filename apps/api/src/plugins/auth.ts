import { SESSION_COOKIE } from '@speakloop/core';
import type { Db, User as DbUser } from '@speakloop/db';
import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { sendError } from '../lib/errors';
import { hashSessionToken } from '../lib/crypto';

declare module 'fastify' {
  interface FastifyRequest {
    user: DbUser | null;
    sessionId: string | null;
  }
}

/** Jeton de la requête : cookie (web) ou en-tête « Authorization: Bearer » (mobile). */
export function readToken(req: FastifyRequest): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim() || null;
  return req.cookies[SESSION_COOKIE] ?? null;
}

/** Retrouve l'utilisateur connecté à partir de sa session, à chaque requête. */
export const authPlugin = fp<{ db: Db }>(async (app, { db }) => {
  app.decorateRequest('user', null);
  app.decorateRequest('sessionId', null);
  app.addHook('preHandler', async (req) => {
    const token = readToken(req);
    if (!token) return;
    const session = await db.session.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      include: { user: true },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) return;
    if (session.user.blockedAt) return;
    req.user = session.user;
    req.sessionId = session.id;
  });
});

/** À placer en preHandler des routes qui exigent une connexion. */
export async function requireUser(req: FastifyRequest, reply: FastifyReply) {
  if (!req.user) return sendError(reply, 401, 'unauthorized', 'Connexion requise');
}

/** Routes du back-office : connexion et rôle admin requis. */
export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
  if (!req.user) return sendError(reply, 401, 'unauthorized', 'Connexion requise');
  if (req.user.role !== 'admin') return sendError(reply, 403, 'forbidden', 'Accès réservé');
}
