import { z } from 'zod';
import { levelCodeSchema, MODULES_PER_LEVEL } from './levels';

/** Contrats du catalogue (F-10, F-11) : liste des niveaux et page d'un niveau. */

export const unitStatusSchema = z.enum([
  'locked_access',
  'locked_order',
  'available',
  'in_progress',
  'completed',
]);

export const levelCardSchema = z.object({
  code: levelCodeSchema,
  order: z.number().int(),
  /** Modules prévus (12) et modules déjà rédigés. */
  modulesPlanned: z.literal(MODULES_PER_LEVEL),
  modulesAvailable: z.number().int(),
  unitsAvailable: z.number().int(),
  completedUnits: z.number().int(),
  /** Droit en cours sur tout le niveau (code d'activation). */
  hasAccess: z.boolean(),
  /** Niveau conseillé par le dernier test de positionnement. */
  recommended: z.boolean(),
});
export type LevelCard = z.infer<typeof levelCardSchema>;

export const catalogUnitSchema = z.object({
  slug: z.string(),
  number: z.number().int(),
  kind: z.enum(['standard', 'review']),
  title: z.string(),
  themeFr: z.string(),
  wordCount: z.number().int(),
  isFree: z.boolean(),
  status: unitStatusSchema,
});
export type CatalogUnit = z.infer<typeof catalogUnitSchema>;

export const levelDetailSchema = levelCardSchema.extend({
  unitOrder: z.enum(['free', 'sequential']),
  modules: z.array(
    z.object({ number: z.number().int(), title: z.string(), units: z.array(catalogUnitSchema) }),
  ),
  /** Unité à proposer en premier : la première en cours, sinon la première disponible. */
  nextUnitSlug: z.string().nullable(),
});
export type LevelDetail = z.infer<typeof levelDetailSchema>;
