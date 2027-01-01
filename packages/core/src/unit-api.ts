import { z } from 'zod';
import { accentSchema } from './accent';
import { unitStatusSchema } from './catalog';
import { levelCodeSchema } from './levels';
import { unitStepSchema } from './steps';

/** Contrats de la page unité (F-20 à F-24). */

const timingSchema = z.object({
  index: z.number().int(),
  startMs: z.number().int(),
  endMs: z.number().int(),
});
export const wordTimingSchema = timingSchema.extend({ word: z.string() });
export type WordTimingPublic = z.infer<typeof wordTimingSchema>;
export type SegmentTimingPublic = z.infer<typeof timingSchema>;

export const unitAudioSchema = z.object({
  accent: accentSchema,
  /** ready : fichier disponible ; missing : pas encore généré (Kokoro). */
  status: z.enum(['ready', 'missing']),
  /** URL signée, valable une heure : la redemander par GET /units/:slug/audio à expiration. */
  url: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  segments: z.array(timingSchema),
  /** Horodatage mot par mot : envoyé seulement une fois le texte débloqué (il contient le texte). */
  words: z.array(wordTimingSchema).nullable(),
});
export type UnitAudioPublic = z.infer<typeof unitAudioSchema>;

export const unitProgressSchema = z.object({
  listenCount: z.number().int(),
  listensRequired: z.number().int(),
  stepsDone: z.array(unitStepSchema),
  completedAt: z.string().nullable(),
  /** Réponses orales enregistrées. */
  oralAnswers: z.number().int(),
  /** Étapes requises qui manquent pour terminer l'unité (R-02) ; vide = bouton Terminer actif. */
  missing: z.array(unitStepSchema),
});

export const vocabItemSchema = z.object({
  id: z.string(),
  word: z.string(),
  formInText: z.string(),
  variantUs: z.string().nullable(),
  variantUk: z.string().nullable(),
  partOfSpeech: z.string(),
  definitionEn: z.string(),
  translationFr: z.string(),
  exampleEn: z.string(),
  /** Marques cochées par l'apprenant (0 à 5, R-04 ; grille manuelle au MVP). */
  marks: z.number().int().min(0).max(5),
});
export type VocabItem = z.infer<typeof vocabItemSchema>;

export const reviewDataSchema = z.object({
  coversUnits: z.array(z.number().int()),
  recycledVocabulary: z.array(z.object({ word: z.string(), from_unit: z.number().int() })),
  grammarRecap: z.array(
    z.object({
      point: z.string(),
      items: z.array(z.object({ sentence: z.string(), answer: z.string() })),
    }),
  ),
});
export type ReviewData = z.infer<typeof reviewDataSchema>;

/** Contenu d'étude de l'unité : envoyé une fois le texte débloqué. */
export const unitStudySchema = z.object({
  vocabulary: z.array(vocabItemSchema),
  grammar: z
    .object({
      titleFr: z.string(),
      explanationFr: z.string(),
      examplesEn: z.array(z.string()),
      tipFr: z.string().nullable(),
    })
    .nullable(),
  review: reviewDataSchema.nullable(),
  prompts: z.array(z.object({ id: z.string(), order: z.number().int(), text: z.string() })),
});
export type UnitStudy = z.infer<typeof unitStudySchema>;

export const recordingSchema = z.object({
  id: z.string(),
  promptId: z.string().nullable(),
  kind: z.enum(['answer', 'reading']),
  accent: accentSchema,
  durationMs: z.number().int(),
  createdAt: z.string(),
  url: z.string().nullable(),
});
export type RecordingPublic = z.infer<typeof recordingSchema>;

/** Taille maximale d'un enregistrement envoyé (environ 5 minutes en Opus). */
export const MAX_RECORDING_BYTES = 5 * 1024 * 1024;
export const MAX_RECORDING_MS = 5 * 60 * 1000;

export const marksBodySchema = z.object({ marks: z.number().int().min(0).max(5) });

export const completeResponseSchema = z.object({
  completed: z.boolean(),
  missing: z.array(unitStepSchema),
  completedAt: z.string().nullable(),
});

export const unitDetailSchema = z.object({
  slug: z.string(),
  title: z.string(),
  kind: z.enum(['standard', 'review']),
  themeFr: z.string(),
  level: levelCodeSchema,
  module: z.object({ number: z.number().int(), title: z.string() }),
  number: z.number().int(),
  passageTitle: z.string(),
  wordCount: z.number().int(),
  status: unitStatusSchema,
  /** Accent retenu pour cette unité (R-07b) : choix dans le lecteur, sinon profil, sinon défaut. */
  accent: accentSchema,
  textUnlocked: z.boolean(),
  segmentCount: z.number().int(),
  /** Phrases du texte : null tant que le texte n'est pas débloqué (R-01). */
  segments: z.array(z.object({ index: z.number().int(), text: z.string() })).nullable(),
  audio: z.object({ us: unitAudioSchema, uk: unitAudioSchema }),
  study: unitStudySchema.nullable(),
  /** Progression de l'apprenant connecté ; null pour un visiteur. */
  progress: unitProgressSchema.nullable(),
});
export type UnitDetail = z.infer<typeof unitDetailSchema>;

export const listenBodySchema = z.object({
  accent: accentSchema,
  /** Durée d'audio réellement parcourue, en millisecondes (voir isCompleteListen). */
  playedMs: z.number().int().min(0),
});
export type ListenBody = z.infer<typeof listenBodySchema>;

export const listenResponseSchema = z.object({
  counted: z.boolean(),
  listenCount: z.number().int(),
  textUnlocked: z.boolean(),
});
export type ListenResponse = z.infer<typeof listenResponseSchema>;

export const stepBodySchema = z.object({ step: unitStepSchema });
export const unitAccentBodySchema = z.object({ accent: accentSchema });

export const audioUrlSchema = z.object({ url: z.string(), expiresAt: z.string() });
export type AudioUrl = z.infer<typeof audioUrlSchema>;

// ─── Surlignage mot par mot ─────────────────────────────────

export interface TextToken {
  text: string;
  /** Index du mot horodaté correspondant, null pour la ponctuation et les espaces. */
  wordIndex: number | null;
}

const WORD_RE = /[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Découpe le texte affiché en jetons et rattache chaque mot à son horodatage.
 * Tolère les écarts de découpage de la synthèse vocale (mot scindé en deux, mot absent).
 */
export function alignTextToWords(text: string, words: readonly { word: string }[]): TextToken[] {
  const tokens: TextToken[] = [];
  let last = 0;
  let j = 0;
  for (const m of text.matchAll(WORD_RE)) {
    if (m.index > last) tokens.push({ text: text.slice(last, m.index), wordIndex: null });
    last = m.index + m[0].length;
    const target = norm(m[0]);
    let found: number | null = null;
    for (let k = j; k < Math.min(j + 4, words.length) && found === null; k++) {
      let acc = '';
      for (let e = k; e < Math.min(k + 3, words.length); e++) {
        acc += norm(words[e]!.word);
        if (acc === target) {
          found = k;
          j = e + 1;
          break;
        }
        if (!target.startsWith(acc)) break;
      }
    }
    tokens.push({ text: m[0], wordIndex: found });
  }
  if (last < text.length) tokens.push({ text: text.slice(last), wordIndex: null });
  return tokens;
}

/** Index du mot joué à l'instant `ms` (le dernier mot commencé), ou null avant le premier mot. */
export function wordAt(
  words: readonly { startMs: number; endMs: number }[],
  ms: number,
): number | null {
  let lo = 0;
  let hi = words.length - 1;
  let ans: number | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid]!.startMs <= ms) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

/**
 * Suit la part de l'audio réellement jouée, par tranches de 250 ms, pour compter une écoute
 * complète (R-01) même si l'apprenant revient en arrière ou change de vitesse.
 */
export class PlayedTracker {
  private readonly buckets: Uint8Array;
  private count = 0;
  constructor(
    readonly durationMs: number,
    readonly bucketMs = 250,
  ) {
    this.buckets = new Uint8Array(Math.max(1, Math.ceil(durationMs / bucketMs)));
  }
  /** À appeler à chaque progression de lecture continue, de `fromMs` à `toMs`. */
  mark(fromMs: number, toMs: number) {
    if (toMs < fromMs || toMs - fromMs > 2000) return; // saut : pas une lecture continue
    for (let b = Math.floor(fromMs / this.bucketMs); b <= Math.floor(toMs / this.bucketMs); b++) {
      if (b >= 0 && b < this.buckets.length && !this.buckets[b]) {
        this.buckets[b] = 1;
        this.count++;
      }
    }
  }
  get playedMs() {
    return Math.min(this.durationMs, this.count * this.bucketMs);
  }
  reset() {
    this.buckets.fill(0);
    this.count = 0;
  }
}

/**
 * Passage de l'audio où l'expression est prononcée (prononciation d'un mot de vocabulaire,
 * F-25), retrouvé dans l'horodatage mot par mot. Null si elle n'y est pas.
 */
export function findPhrase(
  words: readonly { word: string; startMs: number; endMs: number }[],
  phrase: string,
): { startMs: number; endMs: number } | null {
  const target = (phrase.match(WORD_RE) ?? []).map(norm).join('');
  if (!target) return null;
  for (let i = 0; i < words.length; i++) {
    let acc = '';
    for (let j = i; j < words.length && acc.length < target.length; j++) {
      acc += norm(words[j]!.word);
      if (acc === target) return { startMs: words[i]!.startMs, endMs: words[j]!.endMs };
      if (!target.startsWith(acc)) break;
    }
  }
  return null;
}
