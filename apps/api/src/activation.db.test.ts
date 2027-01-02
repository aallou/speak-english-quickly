import { entitlementsResponseSchema, redeemResponseSchema } from '@speakloop/core';
import {
  createCodeBatch,
  createDb,
  exportBatchCsv,
  importContent,
  revokeCodes,
  type Db,
} from '@speakloop/db';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { createMemoryMailer } from './lib/mailer';

const CONTENT = fileURLToPath(new URL('../../../content', import.meta.url));

describe.skipIf(!process.env.DATABASE_URL)("codes d'activation (base réelle)", () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const { mailer, sent } = createMemoryMailer();
  const stamp = Date.now();
  const offerName = `test-offre-${stamp}`;

  async function login(name: string) {
    const email = `test-code-${name}-${stamp}@exemple.fr`;
    await app.inject({ method: 'POST', url: '/v1/auth/request-code', payload: { email } });
    const code = sent.find((m) => m.to === email)!.code;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-code',
      payload: { email, code, client: 'mobile' },
    });
    return { authorization: `Bearer ${res.json().token}` };
  }

  beforeAll(async () => {
    db = createDb();
    if ((await db.unit.count()) === 0) await importContent(db, CONTENT);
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
    await db.user.deleteMany({ where: { email: { startsWith: 'test-code-' } } });
    const offers = await db.offer.findMany({ where: { name: { startsWith: 'test-offre-' } } });
    const ids = offers.map((o) => o.id);
    await db.entitlement.deleteMany({ where: { offerId: { in: ids } } });
    await db.activationCode.deleteMany({ where: { offerId: { in: ids } } });
    await db.offer.deleteMany({ where: { id: { in: ids } } });
    await app.close();
    await db.$disconnect();
  });

  it('un code débloque le niveau, une seule fois, et le contenu payant s’ouvre', async () => {
    const batch = await createCodeBatch(db, {
      offer: { name: offerName, levels: ['B1'], durationDays: 365 },
      count: 3,
    });
    expect(batch.codes).toHaveLength(3);
    expect(batch.codes[0]).toMatch(/^SPKL-B1-[0-9A-Z]{4}-[0-9A-Z]{4}$/);

    const alice = await login('alice');
    const before = await app.inject({
      method: 'GET',
      url: '/v1/units/b1-m01-unit-02',
      headers: alice,
    });
    expect(before.statusCode).toBe(403);
    expect(before.json().error.status).toBe('locked_access');

    // Saisie « à la main » : minuscules et espaces.
    const typed = batch.codes[0]!.toLowerCase().replace(/-/g, ' ');
    const res = await app.inject({
      method: 'POST',
      url: '/v1/activation/redeem',
      headers: alice,
      payload: { code: typed },
    });
    expect(res.statusCode, res.body).toBe(200);
    const { entitlement } = redeemResponseSchema.parse(res.json());
    expect(entitlement).toMatchObject({ offerName, levels: ['B1'], active: true });
    const days =
      (Date.parse(entitlement.expiresAt!) - Date.parse(entitlement.grantedAt)) / 86_400_000;
    expect(days).toBe(365);

    // Le droit est là ; avec l'ordre imposé (réglage par défaut), l'unité 2 attend la fin de l'unité 1.
    const after = await app.inject({
      method: 'GET',
      url: '/v1/units/b1-m01-unit-02',
      headers: alice,
    });
    expect(after.json().error.status).toBe('locked_order');
    const level = await app.inject({ method: 'GET', url: '/v1/levels/B1', headers: alice });
    expect(level.json().hasAccess).toBe(true);
    const statuses = level.json().modules[0].units.map((u: { status: string }) => u.status);
    expect(statuses).not.toContain('locked_access');

    const list = entitlementsResponseSchema.parse(
      (await app.inject({ method: 'GET', url: '/v1/me/entitlements', headers: alice })).json(),
    );
    expect(list.entitlements).toHaveLength(1);

    // Le même code, par un autre compte : refusé.
    const bob = await login('bob');
    const again = await app.inject({
      method: 'POST',
      url: '/v1/activation/redeem',
      headers: bob,
      payload: { code: batch.codes[0] },
    });
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('activation_used');

    const csv = await exportBatchCsv(db, batch.batchId);
    expect(csv.split('\n')[0]).toBe('code,offre,expire_le,utilise_le,utilise_par,revoque_le');
    expect(csv).toContain(`test-code-alice-${stamp}@exemple.fr`);
  });

  it('révoque des codes, avec ou sans retrait des accès déjà ouverts', async () => {
    const { codes, batchId } = await createCodeBatch(db, {
      offer: { name: `${offerName}-revoque`, levels: ['B1'] },
      count: 4,
    });
    const [usedKept, usedRemoved, free, spare] = codes as [string, string, string, string];
    const redeem = (headers: Record<string, string>, code: string) =>
      app.inject({
        method: 'POST',
        url: '/v1/activation/redeem',
        headers,
        payload: { code },
      });
    const hasAccess = async (headers: Record<string, string>) =>
      (await app.inject({ method: 'GET', url: '/v1/levels/B1', headers })).json().hasAccess;
    const dan = await login('dan');
    const eve = await login('eve');
    expect((await redeem(dan, usedKept)).statusCode).toBe(200);
    expect((await redeem(eve, usedRemoved)).statusCode).toBe(200);

    // Sans retrait : le code libre est refusé, l'accès déjà ouvert reste.
    expect(await revokeCodes(db, { codes: [usedKept, free], removeAccess: false })).toEqual({
      revoked: 2,
      accessRemoved: 0,
    });
    const refused = await redeem(dan, free);
    expect(refused.statusCode).toBe(410);
    expect(refused.json().error.code).toBe('activation_revoked');
    expect(await hasAccess(dan)).toBe(true);

    // Avec retrait : seul l'accès lié au code choisi est fermé.
    expect(await revokeCodes(db, { codes: [usedRemoved], removeAccess: true })).toEqual({
      revoked: 1,
      accessRemoved: 1,
    });
    expect(await hasAccess(eve)).toBe(false);
    expect(await hasAccess(dan)).toBe(true);

    // Le lot entier : le dernier code libre, et l'accès gardé jusque-là.
    expect(await revokeCodes(db, { batchId, removeAccess: true })).toEqual({
      revoked: 1,
      accessRemoved: 1,
    });
    expect((await redeem(eve, spare)).statusCode).toBe(410);
    expect(await hasAccess(dan)).toBe(false);
  });

  it('refuse un code inconnu, expiré, ou sans connexion', async () => {
    const batch = await createCodeBatch(db, {
      offer: { name: `${offerName}-expire`, levels: ['B2'] },
      count: 1,
      expiresAt: new Date(Date.now() - 1000),
    });
    const carol = await login('carol');
    const expired = await app.inject({
      method: 'POST',
      url: '/v1/activation/redeem',
      headers: carol,
      payload: { code: batch.codes[0] },
    });
    expect(expired.statusCode).toBe(410);
    expect(expired.json().error.code).toBe('activation_expired');

    const unknown = await app.inject({
      method: 'POST',
      url: '/v1/activation/redeem',
      headers: carol,
      payload: { code: 'SPKL-B1-XXXX-XXXX' },
    });
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json().error.code).toBe('activation_unknown');

    const anon = await app.inject({
      method: 'POST',
      url: '/v1/activation/redeem',
      payload: { code: batch.codes[0] },
    });
    expect(anon.statusCode).toBe(401);
  });
});
