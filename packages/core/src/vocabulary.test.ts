import { describe, expect, it } from 'vitest';
import { computeMarks, isWordMastered } from './vocabulary';

const use = (day: string, accepted = true) => ({ day, accepted });

describe('marques de vocabulaire (R-04)', () => {
  it('compte les utilisations acceptées, plafonnées à 5', () => {
    expect(computeMarks([use('2027-01-01'), use('2027-01-01', false)])).toBe(1);
    expect(computeMarks(Array.from({ length: 8 }, () => use('2027-01-01')))).toBe(5);
  });

  it('en mode coché, 5 marques suffisent', () => {
    expect(isWordMastered(Array.from({ length: 5 }, () => use('2027-01-01')))).toBe(true);
  });

  it('en vérification automatique (V2), il faut au moins 3 jours différents', () => {
    const sameDay = Array.from({ length: 5 }, () => use('2027-01-01'));
    expect(isWordMastered(sameDay, { vocabValidation: 'auto' })).toBe(false);
    const threeDays = ['2027-01-01', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-03'].map(
      (d) => use(d),
    );
    expect(isWordMastered(threeDays, { vocabValidation: 'auto' })).toBe(true);
  });
});
