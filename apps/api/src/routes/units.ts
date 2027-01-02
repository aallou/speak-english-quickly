import {
  ACCENTS,
  accentSchema,
  isCompleteListen,
  isTextUnlocked,
  listenBodySchema,
  marksBodySchema,
  MAX_RECORDING_BYTES,
  MAX_RECORDING_MS,
  missingForCompletion,
  reviewDataSchema,
  resolveAccent,
  stepBodySchema,
  unitAccentBodySchema,
  type Accent,
  type ListenResponse,
  type RecordingPublic,
  type UnitAudioPublic,
  type UnitDetail,
  type UnitStep,
  type AudioUrl,
} from '@speakloop/core';
import { levelCodeFromDb, type Db } from '@speakloop/db';
import { SIGNED_URL_TTL_SECONDS, type Storage } from '@speakloop/storage';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { parseBody, sendError } from '../lib/errors';
import { recordStep } from '../lib/activity';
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
        vocabulary: { orderBy: { order: 'asc' } },
        grammar: true,
        speakingPrompts: { orderBy: { order: 'asc' } },
      },
    });
    // Brouillon : invisible, sauf pour un admin qui le prévisualise.
    if (!unit || (unit.status !== 'published' && req.user?.role !== 'admin')) {
      void sendError(reply, 404, 'not_found', 'Unité inconnue');
      return null;
    }
    const level = levelCodeFromDb(unit.module.level.code);
    const ctx = await learnerContext(db, req.user?.id);
    const { flags, statuses } = await levelStatuses(db, level, unit.module.levelId, ctx);
    // Un admin prévisualise toute unité, même verrouillée pour un apprenant.
    const raw = statuses.get(unit.id)!;
    const status = req.user?.role === 'admin' && raw.startsWith('locked') ? 'available' : raw;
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

  app.get<{ Params: Params; Querystring: { listens?: string } }>(
    '/units/:slug',
    async (req, reply) => {
      const opened = await openUnit(req, reply);
      if (!opened) return;
      const { unit, level, flags, status, progress, ctx } = opened;
      // Visiteur (mode invité, F-42) : ses écoutes sont comptées dans son navigateur. On lui fait
      // confiance, car il n'a accès qu'aux unités gratuites, dont le contenu est public.
      const guestListens = req.user ? 0 : Math.min(50, Math.max(0, Number(req.query.listens) || 0));
      const listenCount = progress?.listenCount ?? guestListens;
      const unlocked = isTextUnlocked(listenCount, flags);
      const segOrder = new Map(unit.segments.map((s) => [s.id, s.order]));
      const userId = req.user?.id;
      const [marks, oralAnswers] = userId
        ? await Promise.all([
            db.wordMark.findMany({
              where: { userId, vocabularyItemId: { in: unit.vocabulary.map((v) => v.id) } },
            }),
            db.recording.count({ where: { userId, unitId: unit.id, kind: 'answer' } }),
          ])
        : [[], 0];
      const marksOf = new Map(marks.map((m) => [m.vocabularyItemId, m.marks]));
      const review = reviewDataSchema.safeParse(unit.reviewData);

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
        study: unlocked
          ? {
              vocabulary: unit.vocabulary.map((v) => ({
                id: v.id,
                word: v.word,
                formInText: v.formInText,
                variantUs: v.variantUs,
                variantUk: v.variantUk,
                partOfSpeech: v.partOfSpeech,
                definitionEn: v.definitionEn,
                translationFr: v.translationFr,
                exampleEn: v.exampleEn,
                marks: marksOf.get(v.id) ?? 0,
              })),
              grammar: unit.grammar
                ? {
                    titleFr: unit.grammar.titleFr,
                    explanationFr: unit.grammar.explanationFr,
                    examplesEn: unit.grammar.examplesEn,
                    tipFr: unit.grammar.tipFr,
                  }
                : null,
              review: review.success ? review.data : null,
              prompts: unit.speakingPrompts.map((p) => ({
                id: p.id,
                order: p.order,
                text: p.text,
              })),
            }
          : null,
        progress: req.user
          ? {
              listenCount,
              listensRequired: flags.listensToUnlockText,
              stepsDone: progress?.stepsDone ?? [],
              completedAt: progress?.completedAt?.toISOString() ?? null,
              oralAnswers,
              missing: missingForCompletion(
                { listenCount, stepsDone: progress?.stepsDone ?? [], oralAnswers },
                flags,
              ),
            }
          : null,
      };
      return detail;
    },
  );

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
        await recordStep(db, userId);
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
      if (!progress?.stepsDone.includes(body.step)) await recordStep(db, userId);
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

  // ─── Vocabulaire, oral, fin d'unité (étape 11) ───────────────

  /** Grille de suivi : l'apprenant coche de 0 à 5 marques par mot (F-26, R-04). */
  app.put<{ Params: { id: string } }>(
    '/vocabulary/:id/marks',
    { preHandler: requireUser },
    async (req, reply) => {
      const body = parseBody(marksBodySchema, req.body, reply);
      if (!body) return;
      const item = await db.vocabularyItem.findUnique({
        where: { id: req.params.id },
        select: { id: true, unit: { select: { slug: true } } },
      });
      if (!item) return sendError(reply, 404, 'not_found', 'Mot inconnu');
      const opened = await openUnit(
        { ...req, params: { slug: item.unit.slug } } as FastifyRequest<{ Params: Params }>,
        reply,
      );
      if (!opened) return;
      const userId = req.user!.id;
      await db.wordMark.upsert({
        where: { userId_vocabularyItemId: { userId, vocabularyItemId: item.id } },
        create: { userId, vocabularyItemId: item.id, marks: body.marks },
        update: { marks: body.marks },
      });
      return { marks: body.marks };
    },
  );

  async function toPublicRecording(r: {
    id: string;
    promptId: string | null;
    kind: 'answer' | 'reading';
    accent: Accent;
    durationMs: number;
    createdAt: Date;
    storageKey: string;
  }): Promise<RecordingPublic> {
    return {
      id: r.id,
      promptId: r.promptId,
      kind: r.kind,
      accent: r.accent,
      durationMs: r.durationMs,
      createdAt: r.createdAt.toISOString(),
      url: await signedUrl(r.storageKey),
    };
  }

  // Les enregistrements arrivent en binaire (audio/webm, audio/mp4…), pas en JSON.
  app.addContentTypeParser(
    /^audio\//,
    { parseAs: 'buffer', bodyLimit: MAX_RECORDING_BYTES },
    (_req, body, done) => done(null, body),
  );

  /**
   * Envoie un enregistrement de réponse orale (F-28). Corps : le fichier audio ;
   * paramètres : promptId, durationMs, accent. L'API le range dans le stockage.
   */
  app.post<{
    Params: Params;
    Querystring: { promptId?: string; durationMs?: string; accent?: string };
  }>('/units/:slug/recordings', { preHandler: requireUser }, async (req, reply) => {
    if (!storage) return sendError(reply, 500, 'internal', 'Stockage non configuré');
    const audio = req.body;
    if (!Buffer.isBuffer(audio) || audio.length === 0) {
      return sendError(reply, 400, 'invalid_body', 'Enregistrement vide');
    }
    const accent = accentSchema.safeParse(req.query.accent);
    const durationMs = Number(req.query.durationMs);
    if (
      !accent.success ||
      !Number.isInteger(durationMs) ||
      durationMs <= 0 ||
      durationMs > MAX_RECORDING_MS
    ) {
      return sendError(reply, 400, 'invalid_body', 'Accent ou durée invalide');
    }
    const opened = await openUnit(req, reply);
    if (!opened) return;
    const { unit, flags, progress } = opened;
    if (!isTextUnlocked(progress?.listenCount ?? 0, flags)) {
      return sendError(reply, 403, 'unit_locked', 'Écoutez d’abord l’audio');
    }
    const promptId = req.query.promptId ?? null;
    if (
      promptId &&
      !(await db.speakingPrompt.findFirst({ where: { id: promptId, unitId: unit.id } }))
    ) {
      return sendError(reply, 400, 'invalid_body', 'Question inconnue');
    }
    const userId = req.user!.id;
    const contentType = (req.headers['content-type'] ?? 'audio/webm').split(';')[0]!;
    const ext = contentType.split('/')[1]?.replace('mpeg', 'mp3') ?? 'webm';
    const key = `recordings/${userId}/${unit.slug}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    await storage.put(key, audio, contentType);
    const rec = await db.recording.create({
      data: {
        userId,
        unitId: unit.id,
        promptId,
        kind: promptId ? 'answer' : 'reading',
        accent: accent.data,
        storageKey: key,
        durationMs,
      },
    });
    if (promptId) {
      const stepsDone = [...new Set<UnitStep>([...(progress?.stepsDone ?? []), 'speak'])];
      await db.unitProgress.upsert({
        where: { userId_unitId: { userId, unitId: unit.id } },
        create: { userId, unitId: unit.id, stepsDone },
        update: { stepsDone },
      });
    }
    await recordStep(db, userId);
    return reply.status(201).send(await toPublicRecording(rec));
  });

  /** Historique des enregistrements de l'apprenant pour cette unité, du plus récent au plus ancien. */
  app.get<{ Params: Params }>(
    '/units/:slug/recordings',
    { preHandler: requireUser },
    async (req, reply) => {
      const opened = await openUnit(req, reply);
      if (!opened) return;
      const rows = await db.recording.findMany({
        where: { userId: req.user!.id, unitId: opened.unit.id },
        orderBy: { createdAt: 'desc' },
      });
      return Promise.all(rows.map(toPublicRecording));
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/recordings/:id',
    { preHandler: requireUser },
    async (req, reply) => {
      const res = await db.recording.deleteMany({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (res.count === 0) return sendError(reply, 404, 'not_found', 'Enregistrement inconnu');
      return { ok: true };
    },
  );

  /** Bouton « Terminer l'unité » (F-31) : accepté quand les étapes requises sont faites (R-02). */
  app.post<{ Params: Params }>(
    '/units/:slug/complete',
    { preHandler: requireUser },
    async (req, reply) => {
      const opened = await openUnit(req, reply);
      if (!opened) return;
      const { unit, flags, progress } = opened;
      const userId = req.user!.id;
      const oralAnswers = await db.recording.count({
        where: { userId, unitId: unit.id, kind: 'answer' },
      });
      const missing = missingForCompletion(
        {
          listenCount: progress?.listenCount ?? 0,
          stepsDone: progress?.stepsDone ?? [],
          oralAnswers,
        },
        flags,
      );
      if (missing.length > 0) {
        return sendError(reply, 409, 'unit_incomplete', 'Étapes manquantes', { missing });
      }
      const completedAt = progress?.completedAt ?? new Date();
      if (!progress?.completedAt) await recordStep(db, userId);
      await db.unitProgress.upsert({
        where: { userId_unitId: { userId, unitId: unit.id } },
        create: { userId, unitId: unit.id, completedAt },
        update: { completedAt },
      });
      return { completed: true, missing: [], completedAt: completedAt.toISOString() };
    },
  );
};
