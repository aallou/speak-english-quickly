import type { ApiErrorCode } from '@speakloop/core';
import type { FastifyReply } from 'fastify';
import type { z } from 'zod';

/** Réponse d'erreur au format unique de l'API : { error: { code, message } }. */
export function sendError(
  reply: FastifyReply,
  status: number,
  code: ApiErrorCode,
  message: string,
  extra: Record<string, unknown> = {},
) {
  return reply.status(status).send({ error: { code, message, ...extra } });
}

/** Valide un corps de requête ; renvoie null (et répond 400) s'il est invalide. */
export function parseBody<T extends z.ZodType>(
  schema: T,
  body: unknown,
  reply: FastifyReply,
): z.infer<T> | null {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    void sendError(
      reply,
      400,
      'invalid_body',
      parsed.error.issues.map((i) => i.message).join(' ; '),
    );
    return null;
  }
  return parsed.data;
}
