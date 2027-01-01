import { z } from 'zod';

/** Demi-niveaux du CECRL proposés par SpeakLoop (cahier des besoins, §15). */
export const LEVEL_CODES = ['A2', 'B1', 'B1+', 'B2', 'B2+', 'C1'] as const;
export const levelCodeSchema = z.enum(LEVEL_CODES);
export type LevelCode = z.infer<typeof levelCodeSchema>;

export const levelSummarySchema = z.object({
  code: levelCodeSchema,
  order: z.number().int().min(1),
  modules: z.number().int().min(1),
  units: z.number().int().min(1),
});
export type LevelSummary = z.infer<typeof levelSummarySchema>;

/** 12 modules par demi-niveau, chacun de 3 unités + 1 révision. */
export const MODULES_PER_LEVEL = 12;
export const UNITS_PER_MODULE = 3;

export function listLevels(): LevelSummary[] {
  return LEVEL_CODES.map((code, i) => ({
    code,
    order: i + 1,
    modules: MODULES_PER_LEVEL,
    units: MODULES_PER_LEVEL * UNITS_PER_MODULE,
  }));
}
