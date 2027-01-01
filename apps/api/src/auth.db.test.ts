import { SESSION_COOKIE, userSchema, verifyCodeResponseSchema } from '@speakloop/core';
import { createDb, type Db } from '@speakloop/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { createMemoryMailer } from './lib/mailer';

// Test d'intégration : ne tourne que si une base est disponible (en local avec `pnpm infra:up`, et en CI).
describe.skipIf(!process.env.DATABASE_URL)('connexion par code (base réelle)', () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const { mailer, sent } = createMemoryMailer();
  const email = `test-auth-${Date.now()}@exemple.fr`;

  beforeAll(async () => {
    db = createDb();
    app = await buildApp(
      {
        NODE_ENV: 'test',
        WEB_ORIGIN: 'http://localhost:3000',
        AUTH_SECRET: 'x'.repeat(32),
        COOKIE_SECURE: false,
      },
      { db, mailer },
    );
  });
  afterAll(async () => {
    await db.user.deleteMany({ where: { email: { startsWith: 'test-auth-' } } });
    await db.loginCode.deleteMany({ where: { email: { startsWith: 'test-auth-' } } });
    await app.close();
    await db.$disconnect();
  });
  beforeEach(() => {
    sent.length = 0;
  });

  const requestCode = (to = email) =>
    app.inject({
      method: 'POST',
      url: '/v1/auth/request-code',
      payload: { email: to, locale: 'fr' },
    });
  const verify = (code: string, to = email, client = 'web') =>
    app.inject({
      method: 'POST',
      url: '/v1/auth/verify-code',
      payload: { email: to, code, client },
    });

  it('envoie un code, crée le compte, pose un cookie de session, puis sert le profil', async () => {
    expect((await requestCode(email.toUpperCase())).statusCode).toBe(202);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(email);
    expect(sent[0]!.code).toMatch(/^\d{6}$/);

    const res = await verify(sent[0]!.code);
    expect(res.statusCode).toBe(200);
    const body = verifyCodeResponseSchema.parse(res.json());
    expect(body).toMatchObject({ isNew: true, user: { email, preferredAccent: null } });
    expect(body.token).toBeUndefined();
    const cookie = res.cookies.find((c) => c.name === SESSION_COOKIE)!;
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
    expect(cookie.maxAge).toBe(30 * 86_400);

    const me = await app.inject({
      method: 'GET',
      url: '/v1/me',
      cookies: { [SESSION_COOKIE]: cookie.value },
    });
    expect(userSchema.parse(me.json()).email).toBe(email);

    const patched = await app.inject({
      method: 'PATCH',
      url: '/v1/me',
      cookies: { [SESSION_COOKIE]: cookie.value },
      payload: { name: 'Samir', preferredAccent: 'uk' },
    });
    expect(patched.json()).toMatchObject({ name: 'Samir', preferredAccent: 'uk' });
  });

  it('refuse un code réutilisé, et compte les essais ratés', async () => {
    await requestCode();
    const code = sent[0]!.code;
    const wrong = code === '000000' ? '111111' : '000000';
    const bad = await verify(wrong);
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error).toMatchObject({ code: 'invalid_code', attemptsLeft: 4 });
    const ok = await verify(code);
    expect(ok.json().isNew).toBe(false);
    expect((await verify(code)).json().error.code).toBe('code_expired');
  });

  it('bloque après 5 essais ratés', async () => {
    const other = `test-auth-essais-${Date.now()}@exemple.fr`;
    await requestCode(other);
    const code = sent[0]!.code;
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i++) await verify(wrong, other);
    expect((await verify(wrong, other)).json().error).toMatchObject({
      code: 'too_many_attempts',
      attemptsLeft: 0,
    });
    expect((await verify(code, other)).json().error.code).toBe('too_many_attempts');
  });

  it('donne le jeton au mobile, et déconnecte tous les appareils', async () => {
    await requestCode();
    const mobile = verifyCodeResponseSchema.parse(
      (await verify(sent[0]!.code, email, 'mobile')).json(),
    );
    expect(mobile.token).toBeTruthy();
    const auth = { authorization: `Bearer ${mobile.token}` };
    expect((await app.inject({ method: 'GET', url: '/v1/me', headers: auth })).statusCode).toBe(
      200,
    );
    expect(
      (await app.inject({ method: 'POST', url: '/v1/auth/logout-all', headers: auth })).statusCode,
    ).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/v1/me', headers: auth })).statusCode).toBe(
      401,
    );
    const active = await db.session.count({ where: { user: { email }, revokedAt: null } });
    expect(active).toBe(0);
  });

  it('limite à 5 codes par heure pour un même email', async () => {
    const other = `test-auth-limite-${Date.now()}@exemple.fr`;
    for (let i = 0; i < 5; i++) expect((await requestCode(other)).statusCode).toBe(202);
    expect((await requestCode(other)).statusCode).toBe(429);
  });

  it('supprime le compte et ses sessions', async () => {
    const other = `test-auth-suppr-${Date.now()}@exemple.fr`;
    await requestCode(other);
    const token = verifyCodeResponseSchema.parse(
      (await verify(sent[0]!.code, other, 'mobile')).json(),
    ).token!;
    const res = await app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(await db.user.count({ where: { email: other } })).toBe(0);
    expect(await db.session.count({ where: { user: { email: other } } })).toBe(0);
  });

  it('refuse le profil sans connexion et les corps invalides', async () => {
    expect((await app.inject({ method: 'GET', url: '/v1/me' })).statusCode).toBe(401);
    const bad = await app.inject({
      method: 'POST',
      url: '/v1/auth/request-code',
      payload: { email: 'nope' },
    });
    expect(bad.json().error.code).toBe('invalid_body');
  });
});
