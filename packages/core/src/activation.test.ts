import { describe, expect, it } from 'vitest';
import {
  ACTIVATION_ALPHABET,
  activationTag,
  formatActivationCode,
  normalizeActivationCode,
  redeemBodySchema,
} from './index';

describe("codes d'activation", () => {
  it('forme SPKL-<niveau>-XXXX-XXXX avec un alphabet sans caractères ambigus', () => {
    const code = formatActivationCode(['B1'], new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]));
    expect(code).toBe('SPKL-B1-3467-9ACD');
    expect(ACTIVATION_ALPHABET).not.toMatch(/[0O1IL5S2Z8B]/);
  });

  it("l'étiquette dit le niveau, ALL ou MIX", () => {
    expect(activationTag(['A2'])).toBe('A2');
    expect(activationTag(['B1+'])).toBe('B1P');
    expect(activationTag(['A2', 'B1', 'B1+', 'B2', 'B2+', 'C1'])).toBe('ALL');
    expect(activationTag(['B1', 'B2'])).toBe('MIX');
  });

  it('un code saisi en minuscules avec des espaces retrouve sa forme', () => {
    const typed = redeemBodySchema.parse({ code: '  spkl b1 3467 9acd ' }).code;
    expect(normalizeActivationCode(typed)).toBe('SPKL-B1-3467-9ACD');
  });
});
