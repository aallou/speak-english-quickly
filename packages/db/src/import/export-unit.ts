import type { UnitFile } from '@speakloop/core';
import type { Db } from '../client';
import { levelCodeFromDb } from '../level-code';

/** Relit une unité de la base au format des fichiers de contenu (éditeur du back-office, export JSON). */
export async function exportUnit(db: Db, slug: string): Promise<UnitFile | null> {
  const u = await db.unit.findUnique({
    where: { slug },
    include: {
      module: { include: { level: true } },
      segments: { orderBy: { order: 'asc' }, include: { timings: true } },
      grammar: true,
      vocabulary: { orderBy: { order: 'asc' } },
      speakingPrompts: { orderBy: { order: 'asc' } },
      audios: { include: { wordTimings: { orderBy: { index: 'asc' } } } },
    },
  });
  if (!u) return null;
  const review = (u.reviewData ?? {}) as {
    coversUnits?: number[];
    recycledVocabulary?: unknown[];
    grammarRecap?: unknown[];
  };
  const audio = {} as UnitFile['audio'];
  for (const a of u.audios) {
    const segTimings = u.segments
      .map((s) => {
        const t = s.timings.find((x) => x.unitAudioId === a.id);
        return t && { index: s.order, start_ms: t.startMs, end_ms: t.endMs };
      })
      .filter((t): t is { index: number; start_ms: number; end_ms: number } => !!t);
    audio[a.accent] = {
      voice: a.voice,
      status: a.status,
      file: a.storageKey,
      duration_ms: a.durationMs,
      segment_timings: segTimings,
      word_timings: a.wordTimings.map((w) => ({
        index: w.index,
        word: w.word,
        start_ms: w.startMs,
        end_ms: w.endMs,
      })),
    };
  }
  return {
    schema_version: 1,
    id: u.slug,
    level: levelCodeFromDb(u.module.level.code),
    module: u.module.number,
    module_title_fr: u.module.titleFr,
    number: u.number,
    kind: u.kind,
    status: u.status,
    title: u.title,
    theme_fr: u.themeFr,
    passage: { title: u.passageTitle, text: u.passageText, word_count: u.wordCount },
    segments: u.segments.map((s) => ({ index: s.order, text: s.text })),
    ...(u.grammar && {
      grammar: {
        title_fr: u.grammar.titleFr,
        explanation_fr: u.grammar.explanationFr,
        examples_en: u.grammar.examplesEn,
        ...(u.grammar.tipFr && { tip_fr: u.grammar.tipFr }),
      },
    }),
    ...(u.vocabulary.length > 0 && {
      vocabulary: u.vocabulary.map((v) => ({
        word: v.word,
        part_of_speech: v.partOfSpeech,
        form_in_text: v.formInText,
        definition_en: v.definitionEn,
        translation_fr: v.translationFr,
        example_en: v.exampleEn,
        ...(v.variantUs && { variant_us: v.variantUs }),
        ...(v.variantUk && { variant_uk: v.variantUk }),
      })),
    }),
    speaking_prompts: u.speakingPrompts.map((p) => p.text),
    ...(u.kind === 'review' && {
      covers_units: review.coversUnits ?? [],
      recycled_vocabulary: review.recycledVocabulary ?? [],
      grammar_recap: review.grammarRecap ?? [],
    }),
    audio,
  };
}
