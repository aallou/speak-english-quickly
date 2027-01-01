import type { FeatureFlags } from './flags';
import type { UnitStep } from './steps';

/** Une écoute compte si au moins 95 % de l'audio a été joué, quelle que soit la vitesse (R-01). */
export const COMPLETE_LISTEN_RATIO = 0.95;

/**
 * `playedMs` = durée d'audio réellement parcourue (positions distinctes jouées), pas le temps passé :
 * à vitesse 0,75 l'écoute dure plus longtemps mais parcourt le même audio.
 */
export function isCompleteListen(playedMs: number, durationMs: number): boolean {
  if (durationMs <= 0) return false;
  return playedMs / durationMs >= COMPLETE_LISTEN_RATIO;
}

/** Le texte est visible après N écoutes complètes, tous accents confondus (R-01, R-07b). */
export function isTextUnlocked(
  completeListens: number,
  flags: Pick<FeatureFlags, 'listensToUnlockText'>,
): boolean {
  return completeListens >= flags.listensToUnlockText;
}

export interface UnitProgressState {
  listenCount: number;
  stepsDone: readonly UnitStep[];
  /** Nombre de réponses orales enregistrées. */
  oralAnswers: number;
  completedAt?: Date | string | null;
}

/** Étapes requises qui manquent encore pour terminer l'unité (R-02). Liste vide = l'unité peut être terminée. */
export function missingForCompletion(
  p: UnitProgressState,
  flags: Pick<FeatureFlags, 'unitCompletionRequires' | 'listensToUnlockText'>,
): UnitStep[] {
  return flags.unitCompletionRequires.filter((step) => {
    if (step === 'listen') return p.listenCount < flags.listensToUnlockText;
    if (step === 'speak') return p.oralAnswers < 1 && !p.stepsDone.includes('speak');
    return !p.stepsDone.includes(step);
  });
}

export function canCompleteUnit(
  p: UnitProgressState,
  flags: Pick<FeatureFlags, 'unitCompletionRequires' | 'listensToUnlockText'>,
): boolean {
  return missingForCompletion(p, flags).length === 0;
}
