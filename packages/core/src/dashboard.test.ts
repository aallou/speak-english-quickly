import { describe, expect, it } from 'vitest';
import { lastDays, mergeUnitProgress, nextStepOf } from './dashboard';
import { UNIT_STEPS } from './steps';

describe('mergeUnitProgress', () => {
  it('garde le maximum des écoutes et l’union des étapes', () => {
    expect(
      mergeUnitProgress(
        { listenCount: 1, stepsDone: ['shadow'] },
        { listenCount: 3, stepsDone: ['listen'] },
      ),
    ).toEqual({
      listenCount: 3,
      stepsDone: ['shadow', 'listen'],
    });
    expect(mergeUnitProgress(null, { listenCount: 2, stepsDone: [] })).toEqual({
      listenCount: 2,
      stepsDone: [],
    });
  });
});

describe('nextStepOf', () => {
  it('suit l’ordre de la méthode', () => {
    expect(nextStepOf(['listen', 'read'], UNIT_STEPS)).toBe('shadow');
    expect(nextStepOf([...UNIT_STEPS], UNIT_STEPS)).toBeNull();
  });
});

describe('lastDays', () => {
  it('donne les 7 derniers jours, passage de mois compris', () => {
    expect(lastDays('2027-03-02', 3)).toEqual(['2027-02-28', '2027-03-01', '2027-03-02']);
  });
});
