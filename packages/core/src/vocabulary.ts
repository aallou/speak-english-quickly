import type { FeatureFlags } from './flags';

/** Un mot est « maîtrisé » à 5 marques (R-04). */
export const MARKS_TO_MASTER = 5;
/** En vérification automatique (V2), les marques doivent venir d'au moins 3 jours différents (§6.2). */
export const MIN_DISTINCT_DAYS_AUTO = 3;

export interface WordUseLite {
  accepted: boolean;
  /** Jour local de l'apprenant, au format AAAA-MM-JJ. */
  day: string;
}

/** Nombre de marques d'un mot : utilisations acceptées, plafonné à 5. */
export function computeMarks(uses: readonly WordUseLite[]): number {
  return Math.min(MARKS_TO_MASTER, uses.filter((u) => u.accepted).length);
}

export function isWordMastered(
  uses: readonly WordUseLite[],
  flags: Pick<FeatureFlags, 'vocabValidation'> = { vocabValidation: 'self' },
): boolean {
  if (computeMarks(uses) < MARKS_TO_MASTER) return false;
  if (flags.vocabValidation === 'self') return true;
  const days = new Set(uses.filter((u) => u.accepted).map((u) => u.day));
  return days.size >= MIN_DISTINCT_DAYS_AUTO;
}
