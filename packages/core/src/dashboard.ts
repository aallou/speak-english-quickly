import { z } from 'zod';
import { levelCodeSchema } from './levels';
import { unitStepSchema } from './steps';

/** Tableau de bord (F-40, F-41) et mode invité (F-42). */

export const dashboardSchema = z.object({
  name: z.string().nullable(),
  streak: z.number().int(),
  today: z.object({
    day: z.string(),
    minutes: z.number().int(),
    goal: z.number().int(),
    goalMet: z.boolean(),
    steps: z.number().int(),
  }),
  /** Les 7 derniers jours, du plus ancien à aujourd'hui. */
  week: z.array(z.object({ day: z.string(), minutes: z.number().int(), active: z.boolean() })),
  /** Unité à reprendre (la dernière commencée), sinon la prochaine à faire. */
  continue: z
    .object({
      slug: z.string(),
      title: z.string(),
      level: levelCodeSchema,
      module: z.number().int(),
      number: z.number().int(),
      kind: z.enum(['standard', 'review']),
      started: z.boolean(),
      /** Prochaine étape à faire dans l'unité. */
      nextStep: unitStepSchema.nullable(),
    })
    .nullable(),
  levels: z.array(
    z.object({
      code: levelCodeSchema,
      completed: z.number().int(),
      available: z.number().int(),
      recommended: z.boolean(),
    }),
  ),
  wordsMastered: z.number().int(),
  unitsCompleted: z.number().int(),
  placementLevel: levelCodeSchema.nullable(),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

export const activityPingResponseSchema = z.object({
  minutes: z.number().int(),
  counted: z.boolean(),
});

/** Progression d'un visiteur, gardée dans le navigateur puis fusionnée à la connexion (F-42). */
export const guestProgressSchema = z.object({
  units: z
    .array(
      z.object({
        slug: z.string(),
        listenCount: z.number().int().min(0).max(50),
        stepsDone: z.array(unitStepSchema),
      }),
    )
    .max(200),
  marks: z
    .array(z.object({ vocabularyItemId: z.string(), marks: z.number().int().min(0).max(5) }))
    .max(2000),
});
export type GuestProgress = z.infer<typeof guestProgressSchema>;

export const mergeResponseSchema = z.object({ units: z.number().int(), marks: z.number().int() });

/**
 * Fusion sans perte : on garde le maximum de chaque compteur et l'union des étapes,
 * pour qu'une progression faite en invité ne fasse jamais reculer celle du compte.
 */
export function mergeUnitProgress(
  server: { listenCount: number; stepsDone: readonly string[] } | null,
  guest: { listenCount: number; stepsDone: readonly string[] },
) {
  return {
    listenCount: Math.max(server?.listenCount ?? 0, guest.listenCount),
    stepsDone: [...new Set([...(server?.stepsDone ?? []), ...guest.stepsDone])],
  };
}

/** Prochaine étape d'une unité, dans l'ordre de la méthode. */
export function nextStepOf(stepsDone: readonly string[], order: readonly string[]): string | null {
  return order.find((s) => !stepsDone.includes(s)) ?? null;
}

/** Jours AAAA-MM-JJ des `n` derniers jours jusqu'à `today` inclus. */
export function lastDays(today: string, n: number): string[] {
  const out: string[] = [];
  const d = new Date(`${today}T12:00:00Z`);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d);
    x.setUTCDate(d.getUTCDate() - i);
    out.push(x.toISOString().slice(0, 10));
  }
  return out;
}
