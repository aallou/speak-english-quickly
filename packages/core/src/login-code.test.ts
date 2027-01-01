import { describe, expect, it } from 'vitest';
import {
  canRequestLoginCode,
  checkLoginCode,
  isLoginCodeFormat,
  loginCodeExpiry,
} from './login-code';

const now = new Date('2027-01-01T12:00:00Z');
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

describe('codes de connexion (R-06b)', () => {
  it('accepte 6 chiffres seulement', () => {
    expect(isLoginCodeFormat('042917')).toBe(true);
    expect(isLoginCodeFormat(' 042917 ')).toBe(true);
    expect(isLoginCodeFormat('42917')).toBe(false);
    expect(isLoginCodeFormat('04291a')).toBe(false);
  });

  it('limite à 5 demandes par heure', () => {
    expect(canRequestLoginCode([1, 5, 10, 20].map(minutesAgo), now)).toBe(true);
    expect(canRequestLoginCode([1, 5, 10, 20, 50].map(minutesAgo), now)).toBe(false);
    expect(canRequestLoginCode([1, 5, 10, 20, 61].map(minutesAgo), now)).toBe(true);
  });

  it('refuse un code utilisé, expiré ou trop essayé', () => {
    const base = { expiresAt: loginCodeExpiry(now), attempts: 0 };
    expect(checkLoginCode(base, now)).toBe('ok');
    expect(checkLoginCode(base, new Date(now.getTime() + 10 * 60_000))).toBe('expired');
    expect(checkLoginCode({ ...base, attempts: 5 }, now)).toBe('too_many_attempts');
    expect(checkLoginCode({ ...base, usedAt: now }, now)).toBe('used');
  });
});
