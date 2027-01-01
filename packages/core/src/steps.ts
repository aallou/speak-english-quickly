import { z } from 'zod';

/** Les 5 étapes d'une unité, dans l'ordre de la méthode. */
export const UNIT_STEPS = ['listen', 'shadow', 'read', 'vocabulary', 'speak'] as const;
export const unitStepSchema = z.enum(UNIT_STEPS);
export type UnitStep = z.infer<typeof unitStepSchema>;
