import { describe, expect, it } from 'vitest';
import { accentSchema, resolveAccent } from './accent';

describe('accent', () => {
  it('applique la priorité lecteur > profil > défaut', () => {
    expect(resolveAccent({ unitOverride: 'uk', preferred: 'us', fallback: 'us' })).toBe('uk');
    expect(resolveAccent({ preferred: 'uk', fallback: 'us' })).toBe('uk');
    expect(resolveAccent({ unitOverride: null, preferred: null, fallback: 'us' })).toBe('us');
  });
  it('refuse un accent inconnu', () => {
    expect(accentSchema.safeParse('au').success).toBe(false);
  });
});
