import { describe, expect, it } from 'vitest';
import { DEFAULT_FLAGS } from './flags';
import { computeUnitStatuses, nextUnitId, type UnitForStatus } from './unit-status';

const now = new Date('2027-01-01T12:00:00Z');
const units: UnitForStatus[] = [1, 2, 3, 4].map((n) => ({
  id: `u${n}`,
  level: 'B1',
  module: 1,
  number: n,
}));
const ent = [{ levelCodes: ['B1'] as const }];

describe('statut des unités (R-03)', () => {
  it('en mode imposé, ouvre une unité quand la précédente est terminée', () => {
    const progress = new Map([['u1', { listenCount: 3, stepsDone: ['listen'], completedAt: now }]]);
    const s = computeUnitStatuses(units, progress, ent, DEFAULT_FLAGS, now);
    expect([...s.values()]).toEqual(['completed', 'available', 'locked_order', 'locked_order']);
    expect(nextUnitId(s)).toBe('u2');
  });

  it('en mode libre, tout est ouvert si le niveau est acheté', () => {
    const progress = new Map([['u3', { listenCount: 1, stepsDone: [] }]]);
    const s = computeUnitStatuses(
      units,
      progress,
      ent,
      { ...DEFAULT_FLAGS, unitOrder: 'free' },
      now,
    );
    expect([...s.values()]).toEqual(['available', 'available', 'in_progress', 'available']);
    expect(nextUnitId(s)).toBe('u3');
  });

  it('sans droit, seule l’unité gratuite est ouverte', () => {
    const s = computeUnitStatuses(
      units,
      new Map(),
      [],
      { ...DEFAULT_FLAGS, unitOrder: 'free' },
      now,
    );
    expect([...s.values()]).toEqual([
      'available',
      'locked_access',
      'locked_access',
      'locked_access',
    ]);
  });
});
