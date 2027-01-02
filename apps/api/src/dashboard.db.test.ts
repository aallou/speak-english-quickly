import { dashboardSchema, localDay } from '@speakloop/core';
import { createDb, importContent, levelCodeToDb, type Db } from '@speakloop/db';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { dayDate } from './lib/activity';
import { createMemoryMailer } from './lib/mailer';

const CONTENT = fileURLToPath(new URL('../../../content', import.meta.url));

describe.skipIf(!process.env.DATABASE_URL)('tableau de bord et mode invité (base réelle)', () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const { mailer, sent } = createMemoryMailer();
  const stamp = Date.now();

  async function login(name: string) {
    const email = `test-dash-${name}-${stamp}@exemple.fr`;
    await app.inject({ method: 'POST', url: '/v1/auth/request-code', payload: { email } });
    const code = sent.find((m) => m.to === email)!.code;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-code',
      payload: { email, code, client: 'mobile' },
    });
    return {
      headers: { authorization: `Bearer ${res.json().token}` },
      userId: res.json().user.id as string,
    };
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
    await db.user.deleteMany({ where: { email: { startsWith: 'test-dash-' } } });
    await app.close();
    await db.$disconnect();
  });

  it('visiteur : ses écoutes locales débloquent le texte d’une unité gratuite', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/units/b1-m01-unit-01?listens=3' });
    expect(res.json().textUnlocked).toBe(true);
    const paid = await app.inject({ method: 'GET', url: '/v1/units/b1-m01-unit-02?listens=3' });
    expect(paid.statusCode).toBe(403);
  });

  it('fusionne la progression invité sans faire reculer celle du compte', async () => {
    const { headers } = await login('fusion');
    const unit = await app.inject({ method: 'GET', url: '/v1/units/b1-m01-unit-01?listens=3' });
    const wordId = unit.json().study.vocabulary[0].id;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/progress/merge',
      headers,
      payload: {
        units: [
          { slug: 'b1-m01-unit-01', listenCount: 3, stepsDone: ['shadow'] },
          { slug: 'b1-m01-unit-02', listenCount: 3, stepsDone: ['listen'] },
        ],
        marks: [{ vocabularyItemId: wordId, marks: 2 }],
      },
    });
    // L'unité 2 est payante : ignorée.
    expect(res.json()).toEqual({ units: 1, marks: 1 });
    await app.inject({
      method: 'POST',
      url: '/v1/progress/merge',
      headers,
      payload: { units: [{ slug: 'b1-m01-unit-01', listenCount: 1, stepsDone: [] }], marks: [] },
    });
    const after = await app.inject({ method: 'GET', url: '/v1/units/b1-m01-unit-01', headers });
    expect(after.json().progress).toMatchObject({
      listenCount: 3,
      stepsDone: ['listen', 'shadow'],
    });
    expect(after.json().study.vocabulary[0].marks).toBe(2);
  });

  it('tableau de bord : streak, objectif du jour et unité à reprendre', async () => {
    const { headers, userId } = await login('tableau');
    await app.inject({
      method: 'PATCH',
      url: '/v1/me',
      headers,
      payload: { timeZone: 'Asia/Tokyo', dailyGoalMin: 10 },
    });
    const today = localDay(new Date(), 'Asia/Tokyo');
    const yesterday = new Date(dayDate(today).getTime() - 86_400_000);
    await db.dailyActivity.create({ data: { userId, date: yesterday, stepsDone: 2, minutes: 12 } });

    let d = dashboardSchema.parse(
      (await app.inject({ method: 'GET', url: '/v1/dashboard', headers })).json(),
    );
    expect(d.streak).toBe(1); // hier compte encore jusqu'à minuit
    expect(d.today).toMatchObject({ day: today, minutes: 0, goal: 10, goalMet: false });
    // Sans niveau conseillé : première unité du premier niveau rédigé (A2 dès que son contenu existe).
    expect(d.continue).toMatchObject({ started: false });
    expect(d.continue?.slug).toMatch(/^[a-c][12]p?-m01-unit-01$/);

    await app.inject({ method: 'POST', url: '/v1/activity/ping', headers });
    const second = await app.inject({ method: 'POST', url: '/v1/activity/ping', headers });
    expect(second.json()).toEqual({ minutes: 1, counted: false });

    await app.inject({
      method: 'POST',
      url: '/v1/progress/merge',
      headers,
      payload: {
        units: [{ slug: 'b1-m01-unit-01', listenCount: 3, stepsDone: ['listen'] }],
        marks: [],
      },
    });
    await app.inject({
      method: 'POST',
      url: '/v1/units/b1-m01-unit-01/steps',
      headers,
      payload: { step: 'shadow' },
    });

    d = dashboardSchema.parse(
      (await app.inject({ method: 'GET', url: '/v1/dashboard', headers })).json(),
    );
    expect(d.streak).toBe(2);
    expect(d.today.steps).toBe(2); // fusion invitée + shadowing
    expect(d.continue).toMatchObject({ slug: 'b1-m01-unit-01', started: true, nextStep: 'read' });
    expect(d.week).toHaveLength(7);
    const b1Units = await db.unit.count({
      where: { status: 'published', module: { level: { code: levelCodeToDb('B1') } } },
    });
    expect(d.levels.find((l) => l.code === 'B1')).toMatchObject({
      completed: 0,
      available: b1Units,
    });
  });
});
