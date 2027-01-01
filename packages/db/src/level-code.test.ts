import { LEVEL_CODES } from '@speakloop/core';
import { describe, expect, it } from 'vitest';
import { levelCodeFromDb, levelCodeToDb } from './level-code';

describe('codes de niveau', () => {
  it('fait l’aller-retour entre le code affiché et la base', () => {
    for (const code of LEVEL_CODES) expect(levelCodeFromDb(levelCodeToDb(code))).toBe(code);
    expect(levelCodeToDb('B1+')).toBe('B1_PLUS');
  });
});
