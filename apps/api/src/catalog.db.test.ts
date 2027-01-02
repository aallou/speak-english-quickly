import { levelCardSchema, levelDetailSchema } from '@speakloop/core';
import { createDb, importContent, levelCodeToDb, type Db } from '@speakloop/db';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { createMemoryMailer } from './lib/mailer';

const CONTENT = fileURLToPath(new URL('../../../content', import.meta.url));

describe.skipIf(!process.env.DATABASE_URL)('catalogue (base réelle)', () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const { mailer, sent } = createMemoryMailer();
  const email = `test-catalog-${Date.now()}@exemple.fr`;
  let auth: Record<string, string>;
  let userId: string;
  // Volume de B1 lu en base après import : le test suit l'ajout de modules.
  let b1Modules = 0;
  let b1Units = 0;

  beforeAll(async () => {
    db = createDb();
    if ((await db.unit.count()) === 0) await importContent(db, CONTENT);
    const b1 = { level: { code: levelCodeToDb('B1') } };
    b1Modules = await db.module.count({
      where: { ...b1, units: { some: { status: 'published' } } },
    });
    b1Units = await db.unit.count({ where: { status: 'published', module: b1 } });
    app = await buildApp(
      {
        NODE_ENV: 'test',
        WEB_ORIGIN: 'http://localhost:3000',
        AUTH_SECRET: 'x'.repeat(32),
        COOKIE_SECURE: false,
      },
      { db, mailer },
    );
    await app.inject({ method: 'POST', url: '/v1/auth/request-code', payload: { email } });
    const res = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-code',
      payload: { email, code: sent[0]!.code, client: 'mobile' },
    });
    auth = { authorization: `Bearer ${res.json().token}` };
    userId = res.json().user.id;
  });
  afterAll(async () => {
    await db.user.deleteMany({ where: { email: { startsWith: 'test-catalog-' } } });
    await db.offer.deleteMany({ where: { name: { startsWith: 'test-catalog-' } } });
    await app.close();
    await db.$disconnect();
  });

  const level = async (headers: Record<string, string> = {}) =>
    levelDetailSchema.parse(
      (await app.inject({ method: 'GET', url: '/v1/levels/B1', headers })).json(),
    );
  const statuses = (d: Awaited<ReturnType<typeof level>>) =>
    d.modules.flatMap((m) => m.units.map((u) => u.status));

  it('liste les 6 niveaux, avec les modules rédigés de B1', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/levels' });
    const levels = levelCardSchema.array().parse(res.json());
    expect(levels.map((l) => l.code)).toEqual(['A2', 'B1', 'B1+', 'B2', 'B2+', 'C1']);
    expect(levels.find((l) => l.code === 'B1')).toMatchObject({
      modulesAvailable: b1Modules,
      unitsAvailable: b1Units,
      hasAccess: false,
    });
  });

  it('sans compte : la première unité est ouverte, les autres verrouillées', async () => {
    const d = await level();
    expect(statuses(d)).toEqual(['available', ...Array(b1Units - 1).fill('locked_access')]);
    expect(d.nextUnitSlug).toBe('b1-m01-unit-01');
  });

  it('accepte le code en minuscules et refuse un niveau inconnu', async () => {
    expect((await app.inject({ method: 'GET', url: '/v1/levels/b1' })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/v1/levels/Z9' })).statusCode).toBe(404);
  });

  it('avec un droit sur B1 et l’ordre imposé : seule la prochaine unité est ouverte', async () => {
    const offer = await db.offer.create({ data: { name: 'test-catalog-b1', levelCodes: ['B1'] } });
    await db.entitlement.create({ data: { userId, offerId: offer.id, source: 'code' } });
    const unit1 = await db.unit.findUniqueOrThrow({ where: { slug: 'b1-m01-unit-01' } });
    await db.unitProgress.create({
      data: { userId, unitId: unit1.id, listenCount: 3, completedAt: new Date() },
    });
    const d = await level(auth);
    expect(d.hasAccess).toBe(true);
    expect(statuses(d)).toEqual([
      'completed',
      'available',
      ...Array(b1Units - 2).fill('locked_order'),
    ]);
    expect(d.nextUnitSlug).toBe('b1-m01-unit-02');
    expect(d.completedUnits).toBe(1);
  });

  it('signale le niveau conseillé par le test', async () => {
    await db.user.update({ where: { id: userId }, data: { placementLevel: 'B1' } });
    const res = await app.inject({ method: 'GET', url: '/v1/levels', headers: auth });
    const b1 = levelCardSchema
      .array()
      .parse(res.json())
      .find((l) => l.code === 'B1');
    expect(b1?.recommended).toBe(true);
  });
});
