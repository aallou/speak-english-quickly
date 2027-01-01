import { describe, expect, it } from 'vitest';
import { DEFAULT_FLAGS } from './flags';
import {
  canCompleteUnit,
  isCompleteListen,
  isTextUnlocked,
  missingForCompletion,
} from './progress';

describe('progression d’une unité', () => {
  it('compte une écoute complète à partir de 95 %', () => {
    expect(isCompleteListen(61_750, 65_000)).toBe(true);
    expect(isCompleteListen(60_000, 65_000)).toBe(false);
    expect(isCompleteListen(10, 0)).toBe(false);
  });

  it('débloque le texte après 3 écoutes par défaut, ou tout de suite avec 0', () => {
    expect(isTextUnlocked(2, DEFAULT_FLAGS)).toBe(false);
    expect(isTextUnlocked(3, DEFAULT_FLAGS)).toBe(true);
    expect(isTextUnlocked(0, { listensToUnlockText: 0 })).toBe(true);
  });

  it('demande 3 écoutes et une réponse orale pour terminer (R-02)', () => {
    const p = { listenCount: 2, stepsDone: [], oralAnswers: 0 };
    expect(missingForCompletion(p, DEFAULT_FLAGS)).toEqual(['listen', 'speak']);
    expect(canCompleteUnit({ ...p, listenCount: 3, oralAnswers: 1 }, DEFAULT_FLAGS)).toBe(true);
  });

  it('suit les étapes requises réglées dans l’admin', () => {
    const flags = {
      ...DEFAULT_FLAGS,
      unitCompletionRequires: ['listen' as const, 'vocabulary' as const],
    };
    const p = { listenCount: 3, stepsDone: [], oralAnswers: 0 };
    expect(missingForCompletion(p, flags)).toEqual(['vocabulary']);
    expect(canCompleteUnit({ ...p, stepsDone: ['vocabulary'] }, flags)).toBe(true);
  });
});
