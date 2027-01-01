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
