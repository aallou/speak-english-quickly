import { accentSchema } from './accent';
import { levelCodeSchema } from './levels';
import { z } from 'zod';

/** Lecture des fichiers de `content/` (format décrit dans content/schema/unit.schema.json). */

const timing = z.object({
  index: z.number().int(),
  start_ms: z.number().int(),
  end_ms: z.number().int(),
});
const wordTiming = timing.extend({ word: z.string() });

const audioSchema = z.object({
  voice: z.string().min(1),
  status: z.enum(['to_generate', 'generated', 'aligned', 'reviewed']),
  file: z.string().nullish(),
  duration_ms: z.number().int().nullish(),
  segment_timings: z.array(timing).nullish(),
  word_timings: z.array(wordTiming).nullish(),
});

const vocabularySchema = z.object({
  word: z.string().min(1),
  part_of_speech: z.string(),
  form_in_text: z.string(),
  definition_en: z.string(),
  translation_fr: z.string(),
  example_en: z.string(),
  variant_us: z.string().optional(),
  variant_uk: z.string().optional(),
});

export const unitFileSchema = z
  .object({
    schema_version: z.literal(1),
    id: z.string().regex(/^[a-z0-9+-]+$/),
    level: levelCodeSchema,
    module: z.number().int().min(1),
    module_title_fr: z.string(),
    number: z.number().int().min(1),
    kind: z.enum(['standard', 'review']),
    status: z.enum(['draft', 'published']),
    title: z.string(),
    theme_fr: z.string(),
    passage: z.object({ title: z.string(), text: z.string(), word_count: z.number().int() }),
    segments: z.array(z.object({ index: z.number().int(), text: z.string() })).min(1),
    grammar: z
      .object({
        title_fr: z.string(),
        explanation_fr: z.string(),
        examples_en: z.array(z.string()),
        tip_fr: z.string().optional(),
      })
      .optional(),
    vocabulary: z.array(vocabularySchema).optional(),
    speaking_prompts: z.array(z.string()).min(1),
    covers_units: z.array(z.number().int()).optional(),
    recycled_vocabulary: z.array(z.unknown()).optional(),
    grammar_recap: z.array(z.unknown()).optional(),
    audio: z.record(accentSchema, audioSchema),
  })
  .superRefine((u, ctx) => {
    if (u.kind === 'standard' && (!u.grammar || u.vocabulary?.length !== 15)) {
      ctx.addIssue({ code: 'custom', message: 'Une unité standard a une grammaire et 15 mots' });
    }
    for (const v of u.vocabulary ?? []) {
      if (!u.passage.text.toLowerCase().includes(v.form_in_text.toLowerCase())) {
        ctx.addIssue({ code: 'custom', message: `« ${v.form_in_text} » absent du texte` });
      }
    }
  });
export type UnitFile = z.infer<typeof unitFileSchema>;

export const placementFileSchema = z.object({
  schema_version: z.literal(1),
  questions: z
    .array(
      z.object({
        id: z.string(),
        skill: z.enum(['grammar', 'vocabulary', 'listening']),
        level: levelCodeSchema,
        prompt: z.string(),
        transcript: z.string().optional(),
        /** Questions d'écoute : un audio par accent, généré à partir de la transcription. */
        audio: z
          .record(
            accentSchema,
            z.object({
              status: z.enum(['to_generate', 'generated', 'reviewed']),
              file: z.string().nullish(),
            }),
          )
          .optional(),
        choices: z.array(z.string()).min(2),
        answer: z.number().int().min(0),
      }),
    )
    .superRefine((qs, ctx) => {
      qs.forEach((q, i) => {
        if (q.answer >= q.choices.length)
          ctx.addIssue({ code: 'custom', path: [i], message: 'Réponse hors des choix' });
        if (q.skill === 'listening' && !q.transcript)
          ctx.addIssue({ code: 'custom', path: [i], message: 'Transcription manquante' });
      });
    }),
});
export type PlacementFile = z.infer<typeof placementFileSchema>;
