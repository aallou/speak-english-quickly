import { describe, expect, it } from 'vitest';
import {
  generateLoginCode,
  hashLoginCode,
  hashSessionToken,
  newSessionToken,
  safeEqualHex,
} from './crypto';
import { loginCodeEmail } from './mailer';

describe('sécurité de la connexion', () => {
  it('génère des codes à 6 chiffres, zéros compris', () => {
    const codes = Array.from({ length: 200 }, generateLoginCode);
    expect(codes.every((c) => /^\d{6}$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBeGreaterThan(190);
  });

  it('lie l’empreinte du code au secret et à l’email', () => {
    const h = hashLoginCode('s'.repeat(32), 'a@b.fr', '123456');
    expect(safeEqualHex(h, hashLoginCode('s'.repeat(32), 'a@b.fr', '123456'))).toBe(true);
    expect(safeEqualHex(h, hashLoginCode('s'.repeat(32), 'c@d.fr', '123456'))).toBe(false);
    expect(safeEqualHex(h, hashLoginCode('t'.repeat(32), 'a@b.fr', '123456'))).toBe(false);
  });

  it('crée des jetons de session longs, stockés sous forme d’empreinte', () => {
    const token = newSessionToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(hashSessionToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('rédige l’email dans la langue de l’apprenant', () => {
    expect(loginCodeEmail('042917', 'fr').subject).toBe(
      '042917 est votre code de connexion SpeakLoop',
    );
    expect(loginCodeEmail('042917', 'en').text).toContain('valid for 10 minutes');
  });
});
