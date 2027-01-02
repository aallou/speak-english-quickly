import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { AUDIO_CONTENT_TYPES, type Storage } from '@speakloop/storage';
import { DEFAULT_FLAGS, isFreeUnit, type LEVEL_CODES, listLevels } from '@speakloop/core';
import type { Db } from '../client';
import type { Prisma } from '../generated/client';
import { levelCodeToDb } from '../level-code';
import type { PlacementFile, UnitFile } from '@speakloop/core';
import { readContent } from './read-content';

const LEVEL_TITLES: Record<(typeof LEVEL_CODES)[number], string> = {
  A2: 'Élémentaire',
  B1: 'Seuil',
  'B1+': 'Seuil avancé',
  B2: 'Avancé',
  'B2+': 'Avancé supérieur',
  C1: 'Autonome',
};

export interface ImportReport {
  levels: number;
  modules: number;
  units: number;
  vocabulary: number;
  placementQuestions: number;
  audiosUploaded: number;
}

/** Clé de l'audio d'une question du test, s'il est généré. */
function readyAudio(a: { status: string; file?: string | null } | undefined): string | null {
  return a && a.status !== 'to_generate' && a.file ? a.file : null;
}

/** Envoie dans le stockage les fichiers audio cités par les unités et le test, présents sur le disque. */
async function uploadAudios(
  units: UnitFile[],
  placement: PlacementFile | null,
  root: string,
  storage: Storage,
  force: boolean,
): Promise<number> {
  let count = 0;
  const audios = [
    ...units.flatMap((u) => Object.values(u.audio)),
    ...(placement?.questions ?? []).flatMap((q) => Object.values(q.audio ?? {})),
  ];
  for (const a of audios) {
    if (!a?.file) continue;
    const path = join(root, a.file);
    if (!existsSync(path)) continue;
    if (!force && (await storage.exists(a.file))) continue;
    const ext = extname(a.file).slice(1);
    await storage.put(
      a.file,
      await readFile(path),
      AUDIO_CONTENT_TYPES[ext] ?? 'application/octet-stream',
    );
    count++;
  }
  return count;
}

/**
 * Importe le contenu JSON en base. Idempotent : on peut le relancer après chaque modification.
 * Les lignes liées à la progression des apprenants (mots, consignes orales) sont mises à jour
 * sur place, jamais supprimées puis recréées, pour ne pas perdre leur historique.
 */
export interface ImportOptions {
  /** Stockage où envoyer les fichiers audio présents dans content/audio (sinon, seules les métadonnées). */
  storage?: Storage;
  /** Renvoie les audios même s'ils sont déjà dans le stockage. */
  forceUpload?: boolean;
}

export async function importContent(
  db: Db,
  contentRoot: string,
  options: ImportOptions = {},
): Promise<ImportReport> {
  const { units, placement } = await readContent(contentRoot);
  const report: ImportReport = {
    levels: 0,
    modules: 0,
    units: 0,
    vocabulary: 0,
    placementQuestions: 0,
    audiosUploaded: 0,
  };
  if (options.storage) {
    await options.storage.ensureBucket();
    report.audiosUploaded = await uploadAudios(
      units,
      placement,
      contentRoot,
      options.storage,
      !!options.forceUpload,
    );
  }

  const levelIds = new Map<string, string>();
  for (const l of listLevels()) {
    const code = levelCodeToDb(l.code);
    const row = await db.level.upsert({
      where: { code },
      create: { code, order: l.order, title: LEVEL_TITLES[l.code] },
      update: { order: l.order, title: LEVEL_TITLES[l.code] },
    });
    levelIds.set(l.code, row.id);
    report.levels++;
  }

  const moduleIds = new Map<string, string>();
  for (const u of units) {
    const key = `${u.level}/${u.module}`;
    if (!moduleIds.has(key)) {
      const levelId = levelIds.get(u.level)!;
      const mod = await db.module.upsert({
        where: { levelId_number: { levelId, number: u.module } },
        create: { levelId, number: u.module, titleFr: u.module_title_fr },
        update: { titleFr: u.module_title_fr },
      });
      moduleIds.set(key, mod.id);
      report.modules++;
    }
    report.vocabulary += await importUnit(db, u, moduleIds.get(key)!);
    report.units++;
  }

  for (const q of placement?.questions ?? []) {
    const data = {
      skill: q.skill,
      level: levelCodeToDb(q.level),
      prompt: q.prompt,
      transcript: q.transcript ?? null,
      audioKeyUs: readyAudio(q.audio?.us),
      audioKeyUk: readyAudio(q.audio?.uk),
      choices: q.choices,
      answer: q.answer,
      active: true,
    };
    await db.placementQuestion.upsert({
      where: { id: q.id },
      create: { id: q.id, ...data },
      update: data,
    });
    report.placementQuestions++;
  }
  return report;
}

/**
 * Enregistre une unité au format des fichiers de contenu (utilisé par le back-office) :
 * crée le module s'il manque, puis met à jour l'unité comme le fait l'import.
 */
export async function saveUnit(db: Db, u: UnitFile): Promise<{ unitId: string }> {
  const level = await db.level.findUniqueOrThrow({ where: { code: levelCodeToDb(u.level) } });
  const mod = await db.module.upsert({
    where: { levelId_number: { levelId: level.id, number: u.module } },
    create: { levelId: level.id, number: u.module, titleFr: u.module_title_fr },
    update: { titleFr: u.module_title_fr },
  });
  await importUnit(db, u, mod.id);
  const unit = await db.unit.findUniqueOrThrow({ where: { slug: u.id }, select: { id: true } });
  return { unitId: unit.id };
}

async function importUnit(db: Db, u: UnitFile, moduleId: string): Promise<number> {
  const data = {
    moduleId,
    number: u.number,
    kind: u.kind,
    title: u.title,
    themeFr: u.theme_fr,
    passageTitle: u.passage.title,
    passageText: u.passage.text,
    wordCount: u.passage.word_count,
    status: u.status,
    // Unité gratuite d'après la règle partagée (R-06, paramètre freeUnitsPerLevel).
    isFree: isFreeUnit(u, DEFAULT_FLAGS),
    reviewData:
      u.kind === 'review'
        ? ({
            coversUnits: u.covers_units ?? [],
            recycledVocabulary: u.recycled_vocabulary ?? [],
            grammarRecap: u.grammar_recap ?? [],
          } as Prisma.InputJsonValue)
        : undefined,
  };

  return db.$transaction(async (tx) => {
    const unit = await tx.unit.upsert({
      where: { slug: u.id },
      create: { slug: u.id, ...data },
      update: data,
    });

    // Phrases : mises à jour par rang, surplus supprimé.
    for (const s of u.segments) {
      await tx.segment.upsert({
        where: { unitId_order: { unitId: unit.id, order: s.index } },
        create: { unitId: unit.id, order: s.index, text: s.text },
        update: { text: s.text },
      });
    }
    await tx.segment.deleteMany({ where: { unitId: unit.id, order: { gt: u.segments.length } } });

    if (u.grammar) {
      const g = {
        titleFr: u.grammar.title_fr,
        explanationFr: u.grammar.explanation_fr,
        examplesEn: u.grammar.examples_en,
        tipFr: u.grammar.tip_fr ?? null,
      };
      await tx.grammar.upsert({
        where: { unitId: unit.id },
        create: { unitId: unit.id, ...g },
        update: g,
      });
    }

    const vocab = u.vocabulary ?? [];
    for (const [i, v] of vocab.entries()) {
      const item = {
        word: v.word,
        formInText: v.form_in_text,
        variantUs: v.variant_us ?? null,
        variantUk: v.variant_uk ?? null,
        partOfSpeech: v.part_of_speech,
        definitionEn: v.definition_en,
        translationFr: v.translation_fr,
        exampleEn: v.example_en,
      };
      await tx.vocabularyItem.upsert({
        where: { unitId_order: { unitId: unit.id, order: i + 1 } },
        create: { unitId: unit.id, order: i + 1, ...item },
        update: item,
      });
    }

    for (const [i, text] of u.speaking_prompts.entries()) {
      await tx.speakingPrompt.upsert({
        where: { unitId_order: { unitId: unit.id, order: i + 1 } },
        create: { unitId: unit.id, order: i + 1, text },
        update: { text },
      });
    }

    // Audios : un par accent ; les horodatages sont remplacés à chaque import.
    for (const [accent, a] of Object.entries(u.audio) as [
      keyof typeof u.audio,
      NonNullable<(typeof u.audio)['us']>,
    ][]) {
      const audioData = {
        voice: a.voice,
        status: a.status,
        storageKey: a.file ?? null,
        durationMs: a.duration_ms ?? null,
      };
      const audio = await tx.unitAudio.upsert({
        where: { unitId_accent: { unitId: unit.id, accent } },
        create: { unitId: unit.id, accent, ...audioData },
        update: audioData,
      });
      await tx.wordTiming.deleteMany({ where: { unitAudioId: audio.id } });
      if (a.word_timings?.length) {
        await tx.wordTiming.createMany({
          data: a.word_timings.map((w) => ({
            unitAudioId: audio.id,
            index: w.index,
            word: w.word,
            startMs: w.start_ms,
            endMs: w.end_ms,
          })),
        });
      }
      await tx.segmentTiming.deleteMany({ where: { unitAudioId: audio.id } });
      if (a.segment_timings?.length) {
        const segs = await tx.segment.findMany({
          where: { unitId: unit.id },
          select: { id: true, order: true },
        });
        const byOrder = new Map(segs.map((s) => [s.order, s.id]));
        await tx.segmentTiming.createMany({
          data: a.segment_timings
            .filter((t) => byOrder.has(t.index))
            .map((t) => ({
              segmentId: byOrder.get(t.index)!,
              unitAudioId: audio.id,
              startMs: t.start_ms,
              endMs: t.end_ms,
            })),
        });
      }
    }
    return vocab.length;
  });
}
