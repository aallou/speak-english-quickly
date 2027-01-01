import { describe, expect, it } from 'vitest';
import { DEFAULT_FLAGS } from './flags';
import { listLevels } from './levels';
import { isCompleteListen, isTextUnlocked, isWordMastered } from './rules';

describe('règles métier', () => {
  it('compte une écoute complète à partir de 95 %', () => {
    expect(isCompleteListen(61_750, 65_000)).toBe(true);
    expect(isCompleteListen(60_000, 65_000)).toBe(false);
    expect(isCompleteListen(10, 0)).toBe(false);
  });

  it('débloque le texte après 3 écoutes par défaut', () => {
    expect(isTextUnlocked(2, DEFAULT_FLAGS)).toBe(false);
    expect(isTextUnlocked(3, DEFAULT_FLAGS)).toBe(true);
    expect(isTextUnlocked(0, { listensToUnlockText: 0 })).toBe(true);
  });

  it('considère un mot maîtrisé à 5 marques', () => {
    expect(isWordMastered(4)).toBe(false);
    expect(isWordMastered(5)).toBe(true);
  });

  it('propose 6 demi-niveaux de 36 unités', () => {
    const levels = listLevels();
    expect(levels.map((l) => l.code)).toEqual(['A2', 'B1', 'B1+', 'B2', 'B2+', 'C1']);
    expect(levels.every((l) => l.units === 36)).toBe(true);
  });
});
