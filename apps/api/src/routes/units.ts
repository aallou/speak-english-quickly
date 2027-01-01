import {
  ACCENTS,
  accentSchema,
  isCompleteListen,
  isTextUnlocked,
  listenBodySchema,
  resolveAccent,
  stepBodySchema,
  unitAccentBodySchema,
  type Accent,
  type ListenResponse,
  type UnitAudioPublic,
  type UnitDetail,
  type UnitStep,
  type AudioUrl,
} from '@speakloop/core';
import { levelCodeFromDb, type Db } from '@speakloop/db';
import { SIGNED_URL_TTL_SECONDS, type Storage } from '@speakloop/storage';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { parseBody, sendError } from '../lib/errors';
import { learnerContext, levelStatuses } from '../lib/learner';
import { requireUser } from '../plugins/auth';

type Params = { slug: string };

/**
 * Page unité (F-20 à F-24). Un visiteur peut ouvrir les unités gratuites ; le texte n'est envoyé
 * qu'après 3 écoutes complètes (R-01), et les audios par URL signée d'une heure.
 */
export const unitRoutes: FastifyPluginAsync<{ db: Db; storage?: Storage }> = async (
  app,
  { db, storage },
) => {
  /** Charge l'unité et vérifie qu'elle est ouverte pour ce visiteur ou cet apprenant. */
  async function openUnit(req: FastifyRequest<{ Params: Params }>, reply: FastifyReply) {
    const unit = await db.unit.findUnique({
      where: { slug: req.params.slug },
      include: {
        module: { include: { level: true } },
        segments: { orderBy: { order: 'asc' } },
        audios: {
          include: { segmentTimings: true, wordTimings: { orderBy: { index: 'asc' } } },
        },
      },
    });
    if (!unit) {
      void sendError(reply, 404, 'not_found', 'Unité inconnue');
      return null;
    }
    const level = levelCodeFromDb(unit.module.level.code);
    const ctx = await learnerContext(db, req.user?.id);
    const { flags, statuses } = await levelStatuses(db, level, unit.module.levelId, ctx);
    const status = statuses.get(unit.id)!;
    if (status === 'locked_access' || status === 'locked_order') {
      void sendError(reply, 403, 'unit_locked', 'Unité verrouillée', { status });
      return null;
    }
    const progress = req.user
      ? await db.unitProgress.findUnique({
          where: { userId_unitId: { userId: req.user.id, unitId: unit.id } },
        })
      : null;
    return { unit, level, flags, status, progress, ctx };
  }

  async function signedUrl(key: string | null) {
    if (!key || !storage) return null;
    return storage.signedGetUrl(key);
  }

  app.get<{ Params: Params }>('/units/:slug', async (req, reply) => {
    const opened = await openUnit(req, reply);
    if (!opened) return;
    const { unit, level, flags, status, progress, ctx } = opened;
    const listenCount = progress?.listenCount ?? 0;
    const unlocked = isTextUnlocked(listenCount, flags);
    const segOrder = new Map(unit.segments.map((s) => [s.id, s.order]));

    const audio = {} as Record<Accent, UnitAudioPublic>;
    for (const accent of ACCENTS) {
      const a = unit.audios.find((x) => x.accent === accent);
      const ready = !!a?.storageKey && a.status !== 'to_generate' && !!storage;
      audio[accent] = {
        accent,
        status: ready ? 'ready' : 'missing',
        url: ready ? await signedUrl(a!.storageKey) : null,
        durationMs: a?.durationMs ?? null,
        segments: (a?.segmentTimings ?? [])
          .map((t) => ({ index: segOrder.get(t.segmentId)!, startMs: t.startMs, endMs: t.endMs }))
          .sort((x, y) => x.index - y.index),
        words:
          unlocked && a
            ? a.wordTimings.map((w) => ({
                index: w.index,
                word: w.word,
                startMs: w.startMs,
                endMs: w.endMs,
              }))
            : null,
      };
    }

    const detail: UnitDetail = {
      slug: unit.slug,
      title: unit.title,
      kind: unit.kind,
      themeFr: unit.themeFr,
      level,
      module: { number: unit.module.number, title: unit.module.titleFr },
      number: unit.number,
      passageTitle: unit.passageTitle,
      wordCount: unit.wordCount,
      status,
      accent: resolveAccent({
        unitOverride: progress?.accentOverride,
        preferred: ctx.user?.preferredAccent,
        fallback: flags.defaultAccent,
      }),
      textUnlocked: unlocked,
      segmentCount: unit.segments.length,
      segments: unlocked ? unit.segments.map((s) => ({ index: s.order, text: s.text })) : null,
      audio,
      progress: req.user
        ? {
            listenCount,
            listensRequired: flags.listensToUnlockText,
            stepsDone: progress?.stepsDone ?? [],
            completedAt: progress?.completedAt?.toISOString() ?? null,
          }
        : null,
    };
    return detail;
  });

  /** Nouvelle URL signée, quand la précédente a expiré (page ouverte plus d'une heure). */
  app.get<{ Params: Params; Querystring: { accent?: string } }>(
    '/units/:slug/audio',
    async (req, reply) => {
      const accent = accentSchema.safeParse(req.query.accent);
      if (!accent.success) return sendError(reply, 400, 'invalid_body', 'Accent inconnu');
      const opened = await openUnit(req, reply);
      if (!opened) return;
      const a = opened.unit.audios.find((x) => x.accent === accent.data);
      const url = a?.status !== 'to_generate' ? await signedUrl(a?.storageKey ?? null) : null;
      if (!url) return sendError(reply, 404, 'not_found', 'Audio pas encore généré');
      const body: AudioUrl = {
        url,
        expiresAt: new Date(Date.now() + SIGNED_URL_TTL_SECONDS * 1000).toISOString(),
      };
      return body;
    },
  );

  /** Déclare une écoute : comptée si au moins 95 % de l'audio a été parcouru (R-01). */
  app.post<{ Params: Params }>(
    '/units/:slug/listens',
    { preHandler: requireUser },
    async (req, reply) => {
      const body = parseBody(listenBodySchema, req.body, reply);
      if (!body) return;
      const opened = await openUnit(req, reply);
      if (!opened) return;
      const { unit, flags } = opened;
      const audio = unit.audios.find((a) => a.accent === body.accent);
      const counted = !!audio?.durationMs && isCompleteListen(body.playedMs, audio.durationMs);
      const userId = req.user!.id;
      let row = opened.progress;
      if (counted) {
        const listenCount = (row?.listenCount ?? 0) + 1;
        const unlocked = isTextUnlocked(listenCount, flags);
        const stepsDone = new Set<UnitStep>(row?.stepsDone ?? []);
        if (unlocked) stepsDone.add('listen');
        row = await db.unitProgress.upsert({
          where: { userId_unitId: { userId, unitId: unit.id } },
          create: {
            userId,
            unitId: unit.id,
            listenCount,
            textUnlocked: unlocked,
            stepsDone: [...stepsDone],
          },
          update: { listenCount, textUnlocked: unlocked, stepsDone: [...stepsDone] },
        });
      }
      const listenCount = row?.listenCount ?? 0;
      const res: ListenResponse = {
        counted,
        listenCount,
        textUnlocked: isTextUnlocked(listenCount, flags),
      };
      return res;
    },
  );

  /** Marque une étape faite (shadowing, lecture…). Les étapes qui suivent l'écoute demandent le texte débloqué. */
  app.post<{ Params: Params }>(
    '/units/:slug/steps',
    { preHandler: requireUser },
    async (req, reply) => {
      const body = parseBody(stepBodySchema, req.body, reply);
      if (!body) return;
      const opened = await openUnit(req, reply);
      if (!opened) return;
      const { unit, flags, progress } = opened;
      if (body.step !== 'listen' && !isTextUnlocked(progress?.listenCount ?? 0, flags)) {
        return sendError(reply, 403, 'unit_locked', 'Écoutez d’abord l’audio');
      }
      const userId = req.user!.id;
      const stepsDone = [...new Set<UnitStep>([...(progress?.stepsDone ?? []), body.step])];
      await db.unitProgress.upsert({
        where: { userId_unitId: { userId, unitId: unit.id } },
        create: { userId, unitId: unit.id, stepsDone },
        update: { stepsDone },
      });
      return { stepsDone };
    },
  );

  /** Bascule US / UK dans le lecteur : retenue pour cette unité (R-07b). */
  app.patch<{ Params: Params }>(
    '/units/:slug/accent',
    { preHandler: requireUser },
    async (req, reply) => {
      const body = parseBody(unitAccentBodySchema, req.body, reply);
      if (!body) return;
      const opened = await openUnit(req, reply);
      if (!opened) return;
      const userId = req.user!.id;
      await db.unitProgress.upsert({
        where: { userId_unitId: { userId, unitId: opened.unit.id } },
        create: { userId, unitId: opened.unit.id, accentOverride: body.accent },
        update: { accentOverride: body.accent },
      });
      return { accent: body.accent };
    },
  );
};
