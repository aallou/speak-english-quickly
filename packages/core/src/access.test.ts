import { describe, expect, it } from 'vitest';
import {
  activationStatus,
  canOpenUnitContent,
  checkActivationCode,
  entitlementExpiry,
  hasLevelAccess,
  isFreeUnit,
  normalizeActivationCode,
  unitRank,
} from './access';
import { DEFAULT_FLAGS } from './flags';

const now = new Date('2027-01-01T12:00:00Z');

describe('accès au contenu', () => {
  it('numérote les unités dans le niveau, révisions comprises', () => {
    expect(unitRank({ module: 1, number: 1 })).toBe(1);
    expect(unitRank({ module: 2, number: 1 })).toBe(5);
  });

  it('rend gratuite la première unité de chaque niveau (R-06)', () => {
    expect(isFreeUnit({ module: 1, number: 1 }, DEFAULT_FLAGS)).toBe(true);
    expect(isFreeUnit({ module: 1, number: 2 }, DEFAULT_FLAGS)).toBe(false);
    expect(isFreeUnit({ module: 1, number: 2 }, { freeUnitsPerLevel: 4 })).toBe(true);
    expect(isFreeUnit({ module: 1, number: 1 }, { freeUnitsPerLevel: 0 })).toBe(false);
  });

  it('tient compte des droits et de leur expiration', () => {
    const ent = [{ levelCodes: ['B1', 'B1+'] as const, expiresAt: new Date('2028-01-01') }];
    expect(hasLevelAccess(ent, 'B1+', now)).toBe(true);
    expect(hasLevelAccess(ent, 'B2', now)).toBe(false);
    expect(
      hasLevelAccess([{ levelCodes: ['B1'], expiresAt: new Date('2026-12-31') }], 'B1', now),
    ).toBe(false);
    expect(canOpenUnitContent({ level: 'C1', module: 1, number: 1 }, [], DEFAULT_FLAGS, now)).toBe(
      true,
    );
    expect(canOpenUnitContent({ level: 'C1', module: 3, number: 2 }, [], DEFAULT_FLAGS, now)).toBe(
      false,
    );
  });
});

describe('codes d’activation (R-05)', () => {
  it('normalise la saisie', () => {
    expect(normalizeActivationCode('  spkl b1 7qx4-m9 ')).toBe('SPKL-B1-7QX4-M9');
  });

  it('refuse un code inconnu, déjà utilisé ou expiré', () => {
    expect(checkActivationCode(null, now)).toBe('unknown');
    expect(checkActivationCode({ redeemedAt: new Date('2026-12-01') }, now)).toBe('already_used');
    expect(checkActivationCode({ expiresAt: new Date('2026-12-31') }, now)).toBe('expired');
    expect(checkActivationCode({ expiresAt: new Date('2027-06-01') }, now)).toBe('ok');
    expect(checkActivationCode({ revokedAt: new Date('2026-12-31') }, now)).toBe('revoked');
  });

  it('donne l’état d’un code pour le back-office', () => {
    const fresh = { redeemedAt: null, expiresAt: null, revokedAt: null };
    const past = new Date('2026-12-31');
    expect(activationStatus(fresh, now)).toBe('available');
    expect(activationStatus({ ...fresh, redeemedAt: past }, now)).toBe('used');
    expect(activationStatus({ ...fresh, expiresAt: past }, now)).toBe('expired');
    expect(activationStatus({ ...fresh, redeemedAt: past, revokedAt: past }, now)).toBe('revoked');
  });

  it('calcule la fin du droit accordé', () => {
    expect(entitlementExpiry(now, 365)?.toISOString()).toBe('2028-01-01T12:00:00.000Z');
    expect(entitlementExpiry(now, null)).toBeNull();
  });
});
