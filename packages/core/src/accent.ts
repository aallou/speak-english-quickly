import { z } from 'zod';

/** Accents proposés pour tous les audios (cahier des besoins, F-21b et §6.3). */
export const ACCENTS = ['us', 'uk'] as const;
export const accentSchema = z.enum(ACCENTS);
export type Accent = z.infer<typeof accentSchema>;

/**
 * Accent à utiliser pour une unité (règle R-07b) :
 * choix fait dans le lecteur pour cette unité, sinon préférence du profil, sinon accent par défaut.
 */
export function resolveAccent(opts: {
  unitOverride?: Accent | null;
  preferred?: Accent | null;
  fallback: Accent;
}): Accent {
  return opts.unitOverride ?? opts.preferred ?? opts.fallback;
}
