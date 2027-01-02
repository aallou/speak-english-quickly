import { adminCodesSchema, publishIssues, unitFileSchema, type UnitFile } from '@speakloop/core';
import { createDb, importContent, type Db } from '@speakloop/db';
import type { Storage } from '@speakloop/storage';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { createMemoryMailer } from './lib/mailer';

const CONTENT = fileURLToPath(new URL('../../../content', import.meta.url));
const TEST_SLUG = 'c1-m01-unit-01';

/** Stockage en mémoire : le back-office n'a besoin que de put et d'URL signées. */
function memoryStorage(): Storage & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    bucket: 'test',
    files,
    ensureBucket: async () => undefined,
    put: async (key, body) => void files.set(key, body),
    exists: async (key) => files.has(key),
    signedGetUrl: async (key) => `http://stockage.test/${key}?sig=1`,
  };
}

describe.skipIf(!process.env.DATABASE_URL)('back-office (base réelle)', () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  const { mailer, sent } = createMemoryMailer();
  const storage = memoryStorage();
  const stamp = Date.now();
  let admin: Record<string, string>;
  let learner: Record<string, string>;

  async function login(name: string) {
    const email = `test-admin-${name}-${stamp}@exemple.fr`;
    await app.inject({ method: 'POST', url: '/v1/auth/request-code', payload: { email } });
    const code = sent.filter((m) => m.to === email).at(-1)!.code;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-code',
      payload: { email, code, client: 'mobile' },
    });
    return {
      status: res.statusCode,
      headers: { authorization: `Bearer ${res.json().token}` },
      userId: res.json().user?.id as string,
      email,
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
      { db, mailer, storage },
    );
    const a = await login('boss');
    await db.user.update({ where: { id: a.userId }, data: { role: 'admin' } });
    admin = a.headers;
    learner = (await login('eleve')).headers;
    await db.unit.deleteMany({ where: { slug: TEST_SLUG } });
  });
  afterAll(async () => {
    await db.unit.deleteMany({ where: { slug: TEST_SLUG } });
    await db.module.deleteMany({ where: { level: { code: 'C1' }, units: { none: {} } } });
    await db.featureFlag.deleteMany({ where: { scopeId: 'C1' } });
    await db.user.deleteMany({ where: { email: { startsWith: 'test-admin-' } } });
    const offers = await db.offer.findMany({ where: { name: { startsWith: 'test-admin-' } } });
    const ids = offers.map((o) => o.id);
    await db.entitlement.deleteMany({ where: { offerId: { in: ids } } });
    await db.activationCode.deleteMany({ where: { offerId: { in: ids } } });
    await db.offer.deleteMany({ where: { id: { in: ids } } });
    await app.close();
    await db.$disconnect();
  });

  it('réservé aux admins', async () => {
    expect((await app.inject({ method: 'GET', url: '/v1/admin/content' })).statusCode).toBe(401);
    const res = await app.inject({ method: 'GET', url: '/v1/admin/content', headers: learner });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('forbidden');
  });

  it("relit une unité au format des fichiers de contenu, à l'identique", async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/v1/admin/units/b1-m01-unit-01',
      headers: admin,
    });
    const { unit } = res.json() as { unit: UnitFile };
    expect(unitFileSchema.safeParse(unit).success).toBe(true);
    const file = JSON.parse(readFileSync(`${CONTENT}/b1/module-01/unit-01.json`, 'utf8'));
    for (const k of ['title', 'passage', 'segments', 'grammar', 'vocabulary', 'speaking_prompts'])
      expect(unit[k as keyof UnitFile], k).toEqual(file[k]);
  });

  it('crée une unité en brouillon, la complète et la publie', async () => {
    const base = (
      await app.inject({ method: 'GET', url: '/v1/admin/units/b1-m01-unit-01', headers: admin })
    ).json().unit as UnitFile;
    const draft: UnitFile = {
      ...base,
      id: TEST_SLUG,
      level: 'C1',
      module: 1,
      module_title_fr: 'Module de test',
      status: 'published', // ignoré : une nouvelle unité est toujours un brouillon
      audio: {} as UnitFile['audio'],
    };
    const created = await app.inject({
      method: 'POST',
      url: '/v1/admin/units',
      headers: admin,
      payload: draft,
    });
    expect(created.statusCode, created.body).toBe(201);
    expect(created.json().unit.status).toBe('draft');
    expect(created.json().publishIssues).toContain('Audio US manquant');

    // Invisible pour un apprenant, visible en prévisualisation pour l'admin.
    const hidden = await app.inject({
      method: 'GET',
      url: `/v1/units/${TEST_SLUG}`,
      headers: learner,
    });
    expect(hidden.statusCode).toBe(404);
    const preview = await app.inject({
      method: 'GET',
      url: `/v1/units/${TEST_SLUG}`,
      headers: admin,
    });
    expect(preview.statusCode).toBe(200);

    // Modification du texte : une erreur de validation est expliquée.
    const bad = await app.inject({
      method: 'PUT',
      url: `/v1/admin/units/${TEST_SLUG}`,
      headers: admin,
      payload: { ...draft, vocabulary: draft.vocabulary!.slice(0, 3) },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.issues.join(' ')).toContain('15 mots');
    const renamed = await app.inject({
      method: 'PUT',
      url: `/v1/admin/units/${TEST_SLUG}`,
      headers: admin,
      payload: { ...draft, title: 'Un nouveau titre' },
    });
    expect(renamed.json().unit.title).toBe('Un nouveau titre');

    const refused = await app.inject({
      method: 'POST',
      url: `/v1/admin/units/${TEST_SLUG}/publish`,
      headers: admin,
    });
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe('unit_not_publishable');

    const timings = draft.segments.map((s, i) => ({
      index: s.index,
      start_ms: i * 1000,
      end_ms: i * 1000 + 900,
    }));
    for (const accent of ['us', 'uk']) {
      const up = await app.inject({
        method: 'POST',
        url: `/v1/admin/units/${TEST_SLUG}/audio/${accent}?durationMs=${timings.length * 1000}`,
        headers: { ...admin, 'content-type': 'audio/mpeg' },
        payload: Buffer.from('ID3 faux mp3'),
      });
      expect(up.statusCode, up.body).toBe(200);
      expect(up.json().storageKey).toMatch(
        new RegExp(`^audio/c1/module-01/${TEST_SLUG}\\.${accent}\\.`),
      );
      const t = await app.inject({
        method: 'PUT',
        url: `/v1/admin/units/${TEST_SLUG}/timings/${accent}`,
        headers: admin,
        payload: { segment_timings: timings },
      });
      expect(t.statusCode, t.body).toBe(200);
    }
    const last = (
      await app.inject({ method: 'GET', url: `/v1/admin/units/${TEST_SLUG}`, headers: admin })
    ).json();
    expect(last.publishIssues).toEqual([]);
    expect(publishIssues(last.unit)).toEqual([]);
    expect(last.unit.audio.us.status).toBe('aligned');

    const ok = await app.inject({
      method: 'POST',
      url: `/v1/admin/units/${TEST_SLUG}/publish`,
      headers: admin,
    });
    expect(ok.statusCode).toBe(200);
    const level = await app.inject({ method: 'GET', url: '/v1/levels/C1', headers: learner });
    expect(level.json().modules[0].units[0].slug).toBe(TEST_SLUG);
    const visible = await app.inject({
      method: 'GET',
      url: `/v1/units/${TEST_SLUG}`,
      headers: learner,
    });
    expect(visible.statusCode).toBe(200);

    await app.inject({
      method: 'POST',
      url: `/v1/admin/units/${TEST_SLUG}/unpublish`,
      headers: admin,
    });
    const gone = await app.inject({
      method: 'GET',
      url: `/v1/units/${TEST_SLUG}`,
      headers: learner,
    });
    expect(gone.statusCode).toBe(404);
  });

  it('crée un lot de codes, le suit et l’exporte en CSV', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/admin/code-batches',
      headers: admin,
      payload: {
        offer: { name: `test-admin-offre-${stamp}`, levels: ['B2'], durationDays: 30 },
        count: 5,
        expiresAt: '2030-12-31',
      },
    });
    expect(res.statusCode, res.body).toBe(201);
    const { batchId, offerId } = res.json();
    const offers = (
      await app.inject({ method: 'GET', url: '/v1/admin/offers', headers: admin })
    ).json();
    const offer = offers.offers.find((o: { id: string }) => o.id === offerId);
    expect(offer.batches[0]).toMatchObject({ batchId, total: 5, redeemed: 0 });
    const csv = await app.inject({
      method: 'GET',
      url: `/v1/admin/code-batches/${batchId}/csv`,
      headers: admin,
    });
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body.trim().split('\n')).toHaveLength(6);

    // Droit accordé à la main, puis retiré.
    const eleve = await db.user.findFirstOrThrow({
      where: { email: `test-admin-eleve-${stamp}@exemple.fr` },
    });
    const granted = await app.inject({
      method: 'POST',
      url: `/v1/admin/users/${eleve.id}/entitlements`,
      headers: admin,
      payload: { offerId },
    });
    expect(granted.statusCode, granted.body).toBe(201);
    expect(granted.json().entitlements[0]).toMatchObject({ source: 'manual', active: true });
    const removed = await app.inject({
      method: 'DELETE',
      url: `/v1/admin/entitlements/${granted.json().entitlements[0].id}`,
      headers: admin,
    });
    expect(removed.json().activeRights).toBe(0);
  });

  it('liste les codes avec leur utilisateur et les révoque', async () => {
    const { batchId } = (
      await app.inject({
        method: 'POST',
        url: '/v1/admin/code-batches',
        headers: admin,
        payload: {
          offer: { name: `test-admin-codes-${stamp}`, levels: ['C1'], durationDays: 30 },
          count: 3,
        },
      })
    ).json();
    const list = async (query: string) =>
      adminCodesSchema.parse(
        (
          await app.inject({
            method: 'GET',
            url: `/v1/admin/codes?batchId=${batchId}&${query}`,
            headers: admin,
          })
        ).json(),
      );
    const all = await list('');
    expect(all.total).toBe(3);
    expect(all.codes.every((c) => c.status === 'available' && !c.user)).toBe(true);
    const code = all.codes[0]!.code;
    const student = await login('codes');
    await app.inject({
      method: 'POST',
      url: '/v1/activation/redeem',
      headers: student.headers,
      payload: { code },
    });

    // Qui a utilisé ce code ? Et l'inverse : quel code pour cette personne ?
    for (const q of [code.slice(-9).toLowerCase(), student.email]) {
      const found = await list(`q=${encodeURIComponent(q)}`);
      expect(found.codes).toHaveLength(1);
      expect(found.codes[0]).toMatchObject({
        code,
        status: 'used',
        accessActive: true,
        user: { id: student.userId, email: student.email },
      });
    }
    expect((await list('status=available')).total).toBe(2);
    expect((await list('page=2')).codes).toEqual([]);
    const batchStats = async () =>
      (await app.inject({ method: 'GET', url: '/v1/admin/offers', headers: admin }))
        .json()
        .offers.flatMap((o: { batches: { batchId: string }[] }) => o.batches)
        .find((b: { batchId: string }) => b.batchId === batchId);
    expect(await batchStats()).toMatchObject({ redeemed: 1, revoked: 0, activeAccess: 1 });

    const revoke = (headers: Record<string, string>, payload: object) =>
      app.inject({ method: 'POST', url: '/v1/admin/codes/revoke', headers, payload });
    expect((await revoke(learner, { batchId, removeAccess: true })).statusCode).toBe(403);
    // Ni codes ni lot, ou les deux : refusé (jamais de révocation générale par erreur).
    expect((await revoke(admin, { removeAccess: true })).statusCode).toBe(400);
    expect((await revoke(admin, { codes: [], removeAccess: true })).statusCode).toBe(400);
    expect((await revoke(admin, { codes: [code], batchId, removeAccess: true })).statusCode).toBe(
      400,
    );
    const done = await revoke(admin, { batchId, removeAccess: true });
    expect(done.json()).toEqual({ revoked: 3, accessRemoved: 1 });
    expect(await batchStats()).toMatchObject({ redeemed: 1, revoked: 3, activeAccess: 0 });
    // L'historique reste : on sait toujours qui avait utilisé le code.
    expect((await list('status=used')).codes[0]).toMatchObject({
      status: 'revoked',
      accessActive: false,
      user: { email: student.email },
    });
  });

  it('cherche, bloque et débloque un utilisateur', async () => {
    const victim = await login('bloque');
    const found = await app.inject({
      method: 'GET',
      url: `/v1/admin/users?q=test-admin-bloque-${stamp}`,
      headers: admin,
    });
    expect(found.json().users).toHaveLength(1);
    await app.inject({
      method: 'PATCH',
      url: `/v1/admin/users/${victim.userId}`,
      headers: admin,
      payload: { blocked: true },
    });
    const me = await app.inject({ method: 'GET', url: '/v1/me', headers: victim.headers });
    expect(me.statusCode).toBe(401);
    const again = await login('bloque');
    expect(again.status).toBe(403);
    await app.inject({
      method: 'PATCH',
      url: `/v1/admin/users/${victim.userId}`,
      headers: admin,
      payload: { blocked: false },
    });
    expect((await login('bloque')).status).toBe(200);
  });

  it('modifie un paramètre pour un niveau sans redéployer', async () => {
    const set = await app.inject({
      method: 'PUT',
      url: '/v1/admin/flags',
      headers: admin,
      payload: { key: 'unitOrder', level: 'C1', value: 'free' },
    });
    expect(set.statusCode, set.body).toBe(200);
    let level = await app.inject({ method: 'GET', url: '/v1/levels/C1' });
    expect(level.json().unitOrder).toBe('free');
    const bad = await app.inject({
      method: 'PUT',
      url: '/v1/admin/flags',
      headers: admin,
      payload: { key: 'unitOrder', level: 'C1', value: 'n-importe-quoi' },
    });
    expect(bad.statusCode).toBe(400);
    await app.inject({
      method: 'PUT',
      url: '/v1/admin/flags',
      headers: admin,
      payload: { key: 'unitOrder', level: 'C1', value: null },
    });
    level = await app.inject({ method: 'GET', url: '/v1/levels/C1' });
    expect(level.json().unitOrder).toBe('sequential');
  });

  it('édite une question du test de positionnement', async () => {
    const list = (
      await app.inject({ method: 'GET', url: '/v1/admin/placement-questions', headers: admin })
    ).json();
    const q = list.questions[0];
    const res = await app.inject({
      method: 'PUT',
      url: `/v1/admin/placement-questions/${q.id}`,
      headers: admin,
      payload: { ...q, answer: 99 },
    });
    expect(res.statusCode).toBe(400);
    const ok = await app.inject({
      method: 'PUT',
      url: `/v1/admin/placement-questions/${q.id}`,
      headers: admin,
      payload: q,
    });
    expect(ok.json()).toEqual(q);
  });
});
