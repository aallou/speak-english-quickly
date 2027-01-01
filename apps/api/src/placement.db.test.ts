import { LEVEL_CODES, placementStateSchema, type PlacementState } from '@speakloop/core';
import { createDb, importContent, levelCodeFromDb, type Db } from '@speakloop/db';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { createMemoryMailer } from './lib/mailer';

const CONTENT = fileURLToPath(new URL('../../../content', import.meta.url));

describe.skipIf(!process.env.DATABASE_URL)('test de positionnement (base réelle)', () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const { mailer, sent } = createMemoryMailer();
  const email = `test-placement-${Date.now()}@exemple.fr`;
  let auth: Record<string, string>;

  beforeAll(async () => {
    db = createDb();
    // La CI importe le contenu avant les tests ; en local, on l'importe si la base est vide.
    if ((await db.placementQuestion.count()) === 0) await importContent(db, CONTENT);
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
  });
  afterAll(async () => {
    await db.user.deleteMany({ where: { email: { startsWith: 'test-placement-' } } });
    await app.close();
    await db.$disconnect();
  });

  const call = async (method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url: `/v1/placement${url}`, headers: auth, payload });

  /** Répond comme un apprenant qui réussit tout jusqu'au niveau `max`. */
  async function takeTest(max: (typeof LEVEL_CODES)[number]): Promise<PlacementState> {
    let state = placementStateSchema.parse((await call('POST', '/start')).json());
    while (!state.done) {
      const q = await db.placementQuestion.findUniqueOrThrow({ where: { id: state.question!.id } });
      const good = LEVEL_CODES.indexOf(levelCodeFromDb(q.level)) <= LEVEL_CODES.indexOf(max);
      const choice = good ? q.answer : (q.answer + 1) % q.choices.length;
      state = placementStateSchema.parse(
        (await call('POST', '/answer', { questionId: q.id, choice })).json(),
      );
    }
    return state;
  }

  it('commence par une question de grammaire B1, sans révéler la réponse', async () => {
    const res = await call('POST', '/start');
    const body = res.json();
    expect(body).toMatchObject({
      done: false,
      position: 1,
      total: 20,
      question: { skill: 'grammar' },
    });
    expect(JSON.stringify(body)).not.toContain('"answer"');
    const q = await db.placementQuestion.findUniqueOrThrow({ where: { id: body.question.id } });
    expect(q.level).toBe('B1');
  });

  it('refuse une réponse à une autre question que la question en cours', async () => {
    const res = await call('POST', '/answer', { questionId: 'pl-c1-01', choice: 0 });
    expect(res.statusCode).toBe(400);
  });

  it('va au bout des 20 questions et enregistre le niveau conseillé', async () => {
    const state = await takeTest('B2');
    expect(state.result?.level).toBe('B2');
    expect(state.question).toBeNull();
    const total = Object.values(state.result!.bySkill).reduce((n, t) => n + t.total, 0);
    expect(total).toBe(20);
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(user.placementLevel).toBe('B2');
    expect((await call('GET', '/result')).json().level).toBe('B2');
    expect((await call('GET', '/current')).statusCode).toBe(404);
  });

  it('permet de refaire le test, le dernier résultat faisant foi', async () => {
    const state = await takeTest('A2');
    expect(state.result?.level).toBe('A2');
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect(user.placementLevel).toBe('A2');
    expect(await db.placementResult.count({ where: { userId: user.id } })).toBe(2);
  });

  it('abandonne le test en cours quand on recommence', async () => {
    await call('POST', '/start');
    await call('POST', '/start');
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    const open = await db.placementAttempt.count({
      where: { userId: user.id, finishedAt: null, abandonedAt: null },
    });
    expect(open).toBe(1);
  });
});
