import { describe, expect, it } from 'vitest';
import { computeStreak, isDailyGoalMet, localDay } from './streak';

describe('série de jours (R-07)', () => {
  it('utilise le jour local de l’apprenant', () => {
    const instant = new Date('2027-01-01T23:30:00Z');
    expect(localDay(instant, 'Europe/Paris')).toBe('2027-01-02');
    expect(localDay(instant, 'America/New_York')).toBe('2027-01-01');
  });

  it('compte les jours consécutifs, et garde la série d’hier tant que la journée n’est pas finie', () => {
    const days = ['2026-12-30', '2026-12-31', '2027-01-01'];
    expect(computeStreak(days, '2027-01-01')).toBe(3);
    expect(computeStreak(days, '2027-01-02')).toBe(3);
    expect(computeStreak(days, '2027-01-03')).toBe(0);
    expect(computeStreak(['2026-12-28', '2027-01-01'], '2027-01-01')).toBe(1);
  });

  it('passe correctement d’une année à l’autre', () => {
    expect(computeStreak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
  });

  it('vérifie l’objectif quotidien', () => {
    expect(isDailyGoalMet(15, 15)).toBe(true);
    expect(isDailyGoalMet(9, 15)).toBe(false);
  });
});
