import type { FeatureFlags } from './flags';

/** Une écoute compte si au moins 95 % de l'audio a été joué (règle R-01). */
export const COMPLETE_LISTEN_RATIO = 0.95;

export function isCompleteListen(playedMs: number, durationMs: number): boolean {
  if (durationMs <= 0) return false;
  return playedMs / durationMs >= COMPLETE_LISTEN_RATIO;
}

/** Le texte d'une unité est visible après N écoutes complètes (R-01, paramètre listensToUnlockText). */
export function isTextUnlocked(
  completeListens: number,
  flags: Pick<FeatureFlags, 'listensToUnlockText'>,
): boolean {
  return completeListens >= flags.listensToUnlockText;
}

/** Un mot est maîtrisé avec 5 marques (R-04). */
export const MARKS_TO_MASTER = 5;

export function isWordMastered(marks: number): boolean {
  return marks >= MARKS_TO_MASTER;
}
