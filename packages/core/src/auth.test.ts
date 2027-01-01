import { describe, expect, it } from 'vitest';
import { requestCodeBodySchema, updateMeBodySchema, verifyCodeBodySchema } from './auth';

describe('contrats de connexion', () => {
  it('normalise l’email', () => {
    expect(requestCodeBodySchema.parse({ email: '  Samir@Exemple.FR ' }).email).toBe(
      'samir@exemple.fr',
    );
    expect(requestCodeBodySchema.safeParse({ email: 'pas-un-email' }).success).toBe(false);
  });

  it('exige un code à 6 chiffres et choisit le web par défaut', () => {
    const body = verifyCodeBodySchema.parse({ email: 'a@b.fr', code: ' 042917 ' });
    expect(body).toMatchObject({ code: '042917', client: 'web' });
    expect(verifyCodeBodySchema.safeParse({ email: 'a@b.fr', code: '12345' }).success).toBe(false);
  });

  it('valide les changements du profil', () => {
    expect(updateMeBodySchema.parse({ preferredAccent: 'uk' })).toEqual({ preferredAccent: 'uk' });
    expect(updateMeBodySchema.safeParse({ preferredAccent: 'au' }).success).toBe(false);
    expect(updateMeBodySchema.safeParse({ name: '' }).success).toBe(false);
  });
});
