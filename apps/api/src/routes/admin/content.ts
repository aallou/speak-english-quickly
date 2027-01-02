import {
  accentSchema,
  MAX_UNIT_AUDIO_BYTES,
  publishIssues,
  timingsBodySchema,
  unitFileSchema,
  type AdminContent,
  type UnitFile,
} from '@speakloop/core';
import { exportUnit, levelCodeFromDb, levelCodeToDb, saveUnit, type Db } from '@speakloop/db';
import type { Storage } from '@speakloop/storage';
import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { z } from 'zod';
import { parseBody, sendError } from '../../lib/errors';
import { requireAdmin } from '../../plugins/auth';

type SlugParams = { slug: string };
type AudioParams = { slug: string; accent: string };

/** Voix par défaut d'un nouvel audio (ADR 0002). */
const DEFAULT_VOICES = { us: 'af_heart', uk: 'bm_fable' } as const;

/**
 * Back-office, contenu (F-60, F-61, F-65). L'éditeur travaille sur l'unité au format des
 * fichiers de content/ (même schéma, mêmes règles de validation), enregistrée en base par
 * la même fonction que l'import.
 */
export const adminContentRoutes: FastifyPluginAsync<{ db: Db; storage?: Storage }> = async (
  app,
  { db, storage },
) => {
  app.addHook('preHandler', requireAdmin);

  // Audios d'unité : fichier binaire (audio/mpeg…), jusqu'à 40 Mo.
  app.addContentTypeParser(
    /^audio\//,
    { parseAs: 'buffer', bodyLimit: MAX_UNIT_AUDIO_BYTES },
    (_req, body, done) => done(null, body),
  );

  app.get('/admin/me', async (req) => ({ id: req.user!.id, email: req.user!.email }));

  app.get('/admin/content', async (): Promise<AdminContent> => {
    const levels = await db.level.findMany({
      orderBy: { order: 'asc' },
      include: {
        modules: {
          orderBy: { number: 'asc' },
          include: {
            units: { orderBy: { number: 'asc' }, include: { audios: true } },
          },
        },
      },
    });
    return {
      levels: levels.map((l) => ({
        code: levelCodeFromDb(l.code),
        title: l.title,
        modules: l.modules.map((m) => ({
          id: m.id,
          number: m.number,
          titleFr: m.titleFr,
          units: m.units.map((u) => ({
            slug: u.slug,
            number: u.number,
            kind: u.kind,
            title: u.title,
            status: u.status,
            updatedAt: u.updatedAt.toISOString(),
            audio: u.audios.map((a) => ({
              accent: a.accent,
              status: a.status,
              hasFile: !!a.storageKey,
            })),
          })),
        })),
      })),
    };
  });

  app.patch<{ Params: { id: string } }>('/admin/modules/:id', async (req, reply) => {
    const body = parseBody(z.object({ titleFr: z.string().trim().min(1) }), req.body, reply);
    if (!body) return;
    const mod = await db.module.update({ where: { id: req.params.id }, data: body });
    return { id: mod.id, titleFr: mod.titleFr };
  });

  /** Valide une unité envoyée par l'éditeur ; répond 400 avec la liste des problèmes. */
  function parseUnit(body: unknown, reply: FastifyReply): UnitFile | null {
    const parsed = unitFileSchema.safeParse(body);
    if (parsed.success) return parsed.data;
    void sendError(reply, 400, 'invalid_body', 'Unité invalide', {
      issues: parsed.error.issues.map((i) => `${i.path.join('.') || 'unité'} : ${i.message}`),
    });
    return null;
  }

  app.get<{ Params: SlugParams }>('/admin/units/:slug', async (req, reply) => {
    const unit = await exportUnit(db, req.params.slug);
    if (!unit) return sendError(reply, 404, 'not_found', 'Unité inconnue');
    return { unit, publishIssues: publishIssues(unit) };
  });

  /** Nouvelle unité, toujours en brouillon. */
  app.post('/admin/units', async (req, reply) => {
    // Une unité neuve n'a pas encore d'audio : on part des voix par défaut, à générer.
    const raw = (req.body ?? {}) as { audio?: Record<string, unknown> };
    const unit = parseUnit(
      {
        ...raw,
        audio: {
          us: { voice: DEFAULT_VOICES.us, status: 'to_generate' },
          uk: { voice: DEFAULT_VOICES.uk, status: 'to_generate' },
          ...raw.audio,
        },
      },
      reply,
    );
    if (!unit) return;
    if (await db.unit.findUnique({ where: { slug: unit.id } }))
      return sendError(reply, 409, 'conflict', 'Une unité porte déjà cet identifiant');
    const taken = await db.unit.findFirst({
      where: {
        number: unit.number,
        module: { number: unit.module, level: { code: levelCodeToDb(unit.level) } },
      },
    });
    if (taken) return sendError(reply, 409, 'conflict', 'Ce module a déjà une unité à ce numéro');
    await saveUnit(db, { ...unit, status: 'draft' });
    const saved = (await exportUnit(db, unit.id))!;
    return reply.status(201).send({ unit: saved, publishIssues: publishIssues(saved) });
  });

  /**
   * Enregistre le texte, les phrases, le vocabulaire, la grammaire et les questions.
   * Le statut et les audios ne changent pas ici (routes dédiées).
   */
  app.put<{ Params: SlugParams }>('/admin/units/:slug', async (req, reply) => {
    const current = await exportUnit(db, req.params.slug);
    if (!current) return sendError(reply, 404, 'not_found', 'Unité inconnue');
    // Les audios se changent par leurs routes : ceux du corps sont ignorés.
    const unit = parseUnit({ ...(req.body as object), audio: current.audio }, reply);
    if (!unit) return;
    if (unit.id !== current.id || unit.level !== current.level)
      return sendError(reply, 400, 'invalid_body', "L'identifiant et le niveau ne changent pas");
    // Phrases modifiées : l'horodatage est gardé par rang ; au-delà du nombre de phrases, il tombe.
    const keep = (a: NonNullable<UnitFile['audio']['us']>) => ({
      ...a,
      segment_timings: a.segment_timings?.filter((t) => t.index <= unit.segments.length),
    });
    const audio = Object.fromEntries(
      Object.entries(current.audio).map(([k, a]) => [k, keep(a)]),
    ) as UnitFile['audio'];
    await saveUnit(db, { ...unit, status: current.status, audio });
    const saved = (await exportUnit(db, unit.id))!;
    return { unit: saved, publishIssues: publishIssues(saved) };
  });

  app.post<{ Params: SlugParams }>('/admin/units/:slug/publish', async (req, reply) => {
    const unit = await exportUnit(db, req.params.slug);
    if (!unit) return sendError(reply, 404, 'not_found', 'Unité inconnue');
    const issues = publishIssues(unit);
    if (issues.length)
      return sendError(reply, 409, 'unit_not_publishable', 'Unité incomplète', { issues });
    await db.unit.update({
      where: { slug: unit.id },
      data: { status: 'published', contentVersion: { increment: 1 } },
    });
    return { status: 'published' };
  });

  app.post<{ Params: SlugParams }>('/admin/units/:slug/unpublish', async (req, reply) => {
    const res = await db.unit.updateMany({
      where: { slug: req.params.slug },
      data: { status: 'draft' },
    });
    if (!res.count) return sendError(reply, 404, 'not_found', 'Unité inconnue');
    return { status: 'draft' };
  });

  async function audioRow(slug: string, accentRaw: string, reply: FastifyReply) {
    const accent = accentSchema.safeParse(accentRaw);
    const unit = await db.unit.findUnique({
      where: { slug },
      include: { module: { include: { level: true } } },
    });
    if (!accent.success || !unit) {
      void sendError(reply, 404, 'not_found', 'Unité ou accent inconnu');
      return null;
    }
    const audio = await db.unitAudio.upsert({
      where: { unitId_accent: { unitId: unit.id, accent: accent.data } },
      create: { unitId: unit.id, accent: accent.data, voice: DEFAULT_VOICES[accent.data] },
      update: {},
    });
    return { unit, audio, accent: accent.data };
  }

  /** Téléverse l'audio d'un accent (F-61). Paramètre durationMs : lu par le navigateur. */
  app.post<{ Params: AudioParams; Querystring: { durationMs?: string } }>(
    '/admin/units/:slug/audio/:accent',
    async (req, reply) => {
      if (!storage) return sendError(reply, 500, 'internal', 'Stockage non configuré');
      const file = req.body;
      if (!Buffer.isBuffer(file) || file.length === 0)
        return sendError(reply, 400, 'invalid_body', 'Fichier audio vide');
      const found = await audioRow(req.params.slug, req.params.accent, reply);
      if (!found) return;
      const { unit, audio, accent } = found;
      const contentType = (req.headers['content-type'] ?? 'audio/mpeg').split(';')[0]!;
      const ext = contentType === 'audio/mpeg' ? 'mp3' : (contentType.split('/')[1] ?? 'mp3');
      const level = levelCodeFromDb(unit.module.level.code).toLowerCase().replace('+', 'p');
      const module = String(unit.module.number).padStart(2, '0');
      // Nom versionné : un nouvel envoi ne sert pas l'ancien fichier depuis un cache.
      const key = `audio/${level}/module-${module}/${unit.slug}.${accent}.${Date.now()}.${ext}`;
      await storage.put(key, file, contentType);
      const durationMs = Number(req.query.durationMs);
      const updated = await db.unitAudio.update({
        where: { id: audio.id },
        data: {
          storageKey: key,
          status: 'generated',
          durationMs: Number.isInteger(durationMs) && durationMs > 0 ? durationMs : null,
        },
      });
      return { accent, storageKey: updated.storageKey, durationMs: updated.durationMs };
    },
  );

  /** URL signée pour écouter l'audio dans l'éditeur, même en brouillon. */
  app.get<{ Params: AudioParams }>('/admin/units/:slug/audio/:accent', async (req, reply) => {
    const found = await audioRow(req.params.slug, req.params.accent, reply);
    if (!found) return;
    const key = found.audio.storageKey;
    if (!key || !storage) return { url: null };
    return { url: await storage.signedGetUrl(key) };
  });

  /** Remplace l'horodatage des phrases (et des mots, s'il est fourni) d'un accent. */
  app.put<{ Params: AudioParams }>('/admin/units/:slug/timings/:accent', async (req, reply) => {
    const body = parseBody(timingsBodySchema, req.body, reply);
    if (!body) return;
    const found = await audioRow(req.params.slug, req.params.accent, reply);
    if (!found) return;
    const { unit, audio } = found;
    const segments = await db.segment.findMany({ where: { unitId: unit.id } });
    const byOrder = new Map(segments.map((s) => [s.order, s.id]));
    const unknown = body.segment_timings.filter((t) => !byOrder.has(t.index));
    if (unknown.length) return sendError(reply, 400, 'invalid_body', 'Phrase inconnue');
    await db.$transaction(async (tx) => {
      await tx.segmentTiming.deleteMany({ where: { unitAudioId: audio.id } });
      await tx.segmentTiming.createMany({
        data: body.segment_timings.map((t) => ({
          segmentId: byOrder.get(t.index)!,
          unitAudioId: audio.id,
          startMs: t.start_ms,
          endMs: t.end_ms,
        })),
      });
      if (body.word_timings) {
        await tx.wordTiming.deleteMany({ where: { unitAudioId: audio.id } });
        await tx.wordTiming.createMany({
          data: body.word_timings.map((w) => ({
            unitAudioId: audio.id,
            index: w.index,
            word: w.word,
            startMs: w.start_ms,
            endMs: w.end_ms,
          })),
        });
      }
      await tx.unitAudio.update({
        where: { id: audio.id },
        data: {
          status: body.segment_timings.length === segments.length ? 'aligned' : audio.status,
          ...(body.duration_ms && { durationMs: body.duration_ms }),
        },
      });
    });
    const saved = (await exportUnit(db, unit.slug))!;
    return { unit: saved, publishIssues: publishIssues(saved) };
  });
};
