import { describe, expect, it } from 'vitest';
import { DEFAULT_FLAGS, resolveFlags } from './flags';

describe('paramètres activables', () => {
  it('garde les valeurs par défaut sans réglage', () => {
    expect(resolveFlags([])).toEqual(DEFAULT_FLAGS);
  });

  it('applique le global puis le niveau, le niveau gagnant', () => {
    const rows = [
      { key: 'unitOrder', scope: 'global' as const, value: 'free' },
      { key: 'unitOrder', scope: 'level' as const, scopeId: 'C1', value: 'sequential' },
      { key: 'listensToUnlockText', scope: 'global' as const, value: 2 },
    ];
    expect(resolveFlags(rows).unitOrder).toBe('free');
    expect(resolveFlags(rows, 'B1').unitOrder).toBe('free');
    expect(resolveFlags(rows, 'C1')).toMatchObject({
      unitOrder: 'sequential',
      listensToUnlockText: 2,
    });
  });

  it('ignore les clés inconnues et les valeurs invalides', () => {
    const rows = [
      { key: 'nope', scope: 'global' as const, value: 1 },
      { key: 'defaultAccent', scope: 'global' as const, value: 'au' },
      { key: 'listensToUnlockText', scope: 'global' as const, value: -1 },
    ];
    expect(resolveFlags(rows)).toEqual(DEFAULT_FLAGS);
  });
});
