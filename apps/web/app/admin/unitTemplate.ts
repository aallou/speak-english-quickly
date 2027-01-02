import type { LevelCode, UnitFile } from '@speakloop/core';

/** Identifiant d'une unité d'après sa place (ex. b1-m02-unit-03, b1p-m01-review-01). */
export function unitSlug(
  level: LevelCode,
  module: number,
  number: number,
  kind: 'standard' | 'review',
) {
  const l = level.toLowerCase().replace('+', 'p');
  const m = String(module).padStart(2, '0');
  return kind === 'review'
    ? `${l}-m${m}-review-${m}`
    : `${l}-m${m}-unit-${String(number).padStart(2, '0')}`;
}

const emptyWord = () => ({
  word: '',
  part_of_speech: '',
  form_in_text: '',
  definition_en: '',
  translation_fr: '',
  example_en: '',
});
export { emptyWord };

/** Unité vide à compléter dans l'éditeur (elle ne sera valide qu'une fois remplie). */
export function blankUnit(
  level: LevelCode,
  module: number,
  moduleTitle: string,
  number: number,
  kind: 'standard' | 'review',
): UnitFile {
  return {
    schema_version: 1,
    id: unitSlug(level, module, number, kind),
    level,
    module,
    module_title_fr: moduleTitle,
    number,
    kind,
    status: 'draft',
    title: '',
    theme_fr: '',
    passage: { title: '', text: '', word_count: 0 },
    segments: [{ index: 1, text: '' }],
    ...(kind === 'standard'
      ? {
          grammar: { title_fr: '', explanation_fr: '', examples_en: [] },
          vocabulary: Array.from({ length: 15 }, emptyWord),
        }
      : { covers_units: [1, 2, 3], recycled_vocabulary: [], grammar_recap: [] }),
    speaking_prompts: ['', '', '', ''],
    audio: {} as UnitFile['audio'],
  };
}

/** Découpe un texte en phrases (après . ! ? …), pour le shadowing. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?…]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Remet l'unité en forme avant l'envoi : rangs des phrases, nombre de mots, lignes vides retirées. */
export function normalizeUnit(u: UnitFile): UnitFile {
  const segments = u.segments
    .map((s) => s.text.trim())
    .filter(Boolean)
    .map((text, i) => ({ index: i + 1, text }));
  return {
    ...u,
    segments,
    passage: {
      ...u.passage,
      word_count: u.passage.text.split(/\s+/).filter(Boolean).length,
    },
    speaking_prompts: u.speaking_prompts.map((p) => p.trim()).filter(Boolean),
    ...(u.grammar && {
      grammar: {
        ...u.grammar,
        examples_en: u.grammar.examples_en.map((e) => e.trim()).filter(Boolean),
        ...(u.grammar.tip_fr?.trim() ? { tip_fr: u.grammar.tip_fr.trim() } : { tip_fr: undefined }),
      },
    }),
    ...(u.vocabulary && {
      vocabulary: u.vocabulary.map((v) => {
        const out = { ...v };
        if (!out.variant_us?.trim()) delete out.variant_us;
        if (!out.variant_uk?.trim()) delete out.variant_uk;
        return out;
      }),
    }),
  };
}

/** Horodatage de départ : les phrases réparties sur la durée au prorata de leur longueur. */
export function spreadTimings(segments: UnitFile['segments'], durationMs: number) {
  const total = segments.reduce((n, s) => n + s.text.length, 0) || 1;
  let t = 0;
  return segments.map((s) => {
    const len = (s.text.length / total) * durationMs;
    const start = Math.round(t);
    t += len;
    return { index: s.index, start_ms: start, end_ms: Math.max(start + 1, Math.round(t) - 150) };
  });
}
