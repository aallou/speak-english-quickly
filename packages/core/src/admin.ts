import { z } from 'zod';
import { ACCENTS, accentSchema } from './accent';
import type { UnitFile } from './content';
import { featureFlagsSchema, type FlagKey } from './flags';
import { levelCodeSchema } from './levels';

// ─── Contenu ─────────────────────────────────────────────────

export const adminUnitRowSchema = z.object({
  slug: z.string(),
  number: z.number(),
  kind: z.enum(['standard', 'review']),
  title: z.string(),
  status: z.enum(['draft', 'published']),
  updatedAt: z.string(),
  audio: z.array(z.object({ accent: accentSchema, status: z.string(), hasFile: z.boolean() })),
});
export const adminContentSchema = z.object({
  levels: z.array(
    z.object({
      code: levelCodeSchema,
      title: z.string(),
      modules: z.array(
        z.object({
          id: z.string(),
          number: z.number(),
          titleFr: z.string(),
          units: z.array(adminUnitRowSchema),
        }),
      ),
    }),
  ),
});
export type AdminContent = z.infer<typeof adminContentSchema>;

/**
 * Ce qui manque pour publier une unité (F-65) : un audio par accent, avec sa durée et
 * l'horodatage de chaque phrase (sinon le shadowing et le compteur d'écoutes ne marchent pas).
 */
export function publishIssues(u: UnitFile): string[] {
  const issues: string[] = [];
  for (const accent of ACCENTS) {
    const a = u.audio[accent];
    const label = accent.toUpperCase();
    if (!a?.file) {
      issues.push(`Audio ${label} manquant`);
      continue;
    }
    if (!a.duration_ms) issues.push(`Durée de l'audio ${label} inconnue`);
    const timed = new Set((a.segment_timings ?? []).map((t) => t.index));
    const missing = u.segments.filter((s) => !timed.has(s.index)).length;
    if (missing > 0) issues.push(`Audio ${label} : ${missing} phrase(s) sans horodatage`);
  }
  return issues;
}

/** Horodatage envoyé par l'éditeur (ou repris du JSON produit par generate_kokoro.py). */
const timing = z.object({
  index: z.number().int().min(1),
  start_ms: z.number().int().min(0),
  end_ms: z.number().int().min(0),
});
export const timingsBodySchema = z.object({
  duration_ms: z.number().int().positive().optional(),
  segment_timings: z.array(timing).refine((ts) => ts.every((t) => t.end_ms > t.start_ms), {
    message: 'Chaque phrase doit finir après son début',
  }),
  word_timings: z
    .array(timing.extend({ word: z.string(), index: z.number().int().min(0) }))
    .optional(),
});
export type TimingsBody = z.infer<typeof timingsBodySchema>;

export const MAX_UNIT_AUDIO_BYTES = 40 * 1024 * 1024;

// ─── Test de positionnement ─────────────────────────────────

export const adminPlacementQuestionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'Identifiant : minuscules, chiffres et tirets'),
  skill: z.enum(['grammar', 'vocabulary', 'listening']),
  level: levelCodeSchema,
  prompt: z.string().min(1),
  transcript: z.string().nullable(),
  choices: z.array(z.string().min(1)).min(2).max(6),
  answer: z.number().int().min(0),
  active: z.boolean(),
});
export type AdminPlacementQuestion = z.infer<typeof adminPlacementQuestionSchema>;
export const adminPlacementListSchema = z.object({
  questions: z.array(adminPlacementQuestionSchema),
});

// ─── Offres et codes ────────────────────────────────────────

export const adminOffersSchema = z.object({
  offers: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      levels: z.array(levelCodeSchema),
      durationDays: z.number().nullable(),
      batches: z.array(
        z.object({
          batchId: z.string(),
          createdAt: z.string(),
          total: z.number(),
          redeemed: z.number(),
          revoked: z.number(),
          /** Accès en cours ouverts par les codes de ce lot. */
          activeAccess: z.number(),
          expiresAt: z.string().nullable(),
        }),
      ),
    }),
  ),
});
export type AdminOffers = z.infer<typeof adminOffersSchema>;

export const createBatchBodySchema = z
  .object({
    offerId: z.string().optional(),
    offer: z
      .object({
        name: z.string().trim().min(1).max(80),
        levels: z.array(levelCodeSchema).min(1),
        durationDays: z.number().int().positive().nullable(),
      })
      .optional(),
    count: z.number().int().min(1).max(5000),
    expiresAt: z.string().date().nullable().optional(),
  })
  .refine((b) => !!b.offerId !== !!b.offer, {
    message: 'Choisir une offre existante ou en créer une',
  });
export type CreateBatchBody = z.infer<typeof createBatchBodySchema>;
export const createBatchResponseSchema = z.object({
  batchId: z.string(),
  offerId: z.string(),
  count: z.number(),
});

export const ADMIN_CODES_PAGE_SIZE = 50;

/** `used` regroupe tous les codes utilisés, même révoqués ensuite. */
export const adminCodesQuerySchema = z.object({
  /** Morceau de code, d'email ou de prénom. */
  q: z.string().trim().max(200).optional(),
  batchId: z.string().optional(),
  status: z.enum(['available', 'used', 'expired', 'revoked']).optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type AdminCodesQuery = z.input<typeof adminCodesQuerySchema>;

export const adminCodeRowSchema = z.object({
  code: z.string(),
  batchId: z.string(),
  offerName: z.string(),
  levels: z.array(levelCodeSchema),
  status: z.enum(['available', 'used', 'expired', 'revoked']),
  createdAt: z.string(),
  expiresAt: z.string().nullable(),
  redeemedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  /** Qui l'a utilisé (null si le code est libre, ou si le compte a été supprimé). */
  user: z.object({ id: z.string(), email: z.string(), name: z.string().nullable() }).nullable(),
  /** L'accès ouvert par ce code est-il encore en cours ? */
  accessActive: z.boolean(),
});
export type AdminCodeRow = z.infer<typeof adminCodeRowSchema>;
export const adminCodesSchema = z.object({
  codes: z.array(adminCodeRowSchema),
  total: z.number(),
});

/** Révocation d'une sélection de codes ou d'un lot entier. */
export const revokeCodesBodySchema = z
  .object({
    codes: z.array(z.string()).min(1).max(5000).optional(),
    batchId: z.string().min(1).optional(),
    /** Retirer aussi l'accès des personnes qui ont déjà utilisé ces codes. */
    removeAccess: z.boolean(),
  })
  .refine((b) => !!b.codes !== !!b.batchId, { message: 'Choisir des codes ou un lot' });
export type RevokeCodesBody = z.infer<typeof revokeCodesBodySchema>;
export const revokeCodesResponseSchema = z.object({
  revoked: z.number(),
  accessRemoved: z.number(),
});

// ─── Utilisateurs ───────────────────────────────────────────

export const adminUserRowSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  role: z.enum(['learner', 'admin']),
  blocked: z.boolean(),
  createdAt: z.string(),
  activeRights: z.number(),
  unitsCompleted: z.number(),
});
export const adminUsersSchema = z.object({ users: z.array(adminUserRowSchema) });
export const adminUserDetailSchema = adminUserRowSchema.extend({
  placementLevel: levelCodeSchema.nullable(),
  lastActiveDay: z.string().nullable(),
  entitlements: z.array(
    z.object({
      id: z.string(),
      offerName: z.string(),
      levels: z.array(levelCodeSchema),
      source: z.enum(['code', 'subscription', 'manual']),
      /** Code d'activation à l'origine du droit. */
      code: z.string().nullable(),
      grantedAt: z.string(),
      expiresAt: z.string().nullable(),
      active: z.boolean(),
    }),
  ),
});
export type AdminUserDetail = z.infer<typeof adminUserDetailSchema>;
export const updateUserBodySchema = z.object({
  blocked: z.boolean().optional(),
  role: z.enum(['learner', 'admin']).optional(),
});
export const grantBodySchema = z.object({
  offerId: z.string(),
  durationDays: z.number().int().positive().nullable().optional(),
});

// ─── Paramètres activables ──────────────────────────────────

export const adminFlagsSchema = z.object({
  defaults: featureFlagsSchema,
  rows: z.array(
    z.object({
      key: z.string(),
      scope: z.enum(['global', 'level']),
      level: levelCodeSchema.nullable(),
      value: z.unknown(),
      updatedAt: z.string(),
    }),
  ),
});
export type AdminFlags = z.infer<typeof adminFlagsSchema>;

export const setFlagBodySchema = z
  .object({
    key: z.string(),
    level: levelCodeSchema.nullable(),
    /** null = revenir à la valeur héritée (supprime la ligne). */
    value: z.unknown(),
  })
  .superRefine((b, ctx) => {
    const field = featureFlagsSchema.shape[b.key as FlagKey];
    if (!field) return ctx.addIssue({ code: 'custom', message: `Paramètre inconnu : ${b.key}` });
    if (b.value !== null && !field.safeParse(b.value).success)
      ctx.addIssue({ code: 'custom', message: `Valeur invalide pour ${b.key}` });
  });
