import { unitDetailSchema } from '@speakloop/core';
import { createDb, importContent, type Db } from '@speakloop/db';
import { createStorage, storageConfigFromEnv } from '@speakloop/storage';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { createMemoryMailer } from './lib/mailer';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const storageConfig = storageConfigFromEnv();

describe.skipIf(!process.env.DATABASE_URL)('page unité (base réelle)', () => {
  let db: Db;
  let app: Awaited<ReturnType<typeof buildApp>>;
  let tmp: string;
  const { mailer, sent } = createMemoryMailer();
  const stamp = Date.now();
  const storage = storageConfig ? createStorage(storageConfig) : undefined;

  async function login(name: string) {
    const email = `test-units-${name}-${stamp}@exemple.fr`;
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
    // Contenu avec un audio provisoire (bips horodatés), généré dans un dossier temporaire.
    // Seul B1 module 1 sert ici : importer tous les niveaux dépasserait le délai du hook.
    tmp = mkdtempSync(join(tmpdir(), 'speakloop-content-'));
    cpSync(join(REPO, 'content/b1/module-01'), join(tmp, 'b1/module-01'), { recursive: true });
    cpSync(join(REPO, 'content/placement'), join(tmp, 'placement'), { recursive: true });
    execFileSync('python3', [join(REPO, 'scripts/audio/placeholder_audio.py'), tmp, 'unit-01']);
    await importContent(db, tmp, { storage });
    app = await buildApp(
      {
        NODE_ENV: 'test',
        WEB_ORIGIN: 'http://localhost:3000',
        AUTH_SECRET: 'x'.repeat(32),
        COOKIE_SECURE: false,
      },
      { db, mailer, storage },
    );
  }, 60_000);
  afterAll(async () => {
    await db.user.deleteMany({ where: { email: { startsWith: 'test-units-' } } });
    await app.close();
    await db.$disconnect();
    rmSync(tmp, { recursive: true, force: true });
  });

  const get = async (slug: string, headers: Record<string, string> = {}) =>
    app.inject({ method: 'GET', url: `/v1/units/${slug}`, headers });

  it('visiteur : l’unité gratuite s’ouvre, sans le texte ni les mots', async () => {
    const res = await get('b1-m01-unit-01');
    expect(res.statusCode).toBe(200);
    const u = unitDetailSchema.parse(res.json());
    expect(u).toMatchObject({ textUnlocked: false, segments: null, progress: null, accent: 'us' });
    expect(u.audio.us.words).toBeNull();
    expect(u.audio.us.segments).toHaveLength(u.segmentCount);
    expect(JSON.stringify(res.json())).not.toContain('Karim');
  });

  it.skipIf(!storage)('l’audio est servi par une URL signée qui fonctionne', async () => {
    const u = unitDetailSchema.parse((await get('b1-m01-unit-01')).json());
    expect(u.audio.us.status).toBe('ready');
    const audio = await fetch(u.audio.us.url!);
    expect(audio.status).toBe(200);
    expect(audio.headers.get('content-type')).toMatch(/^audio\//);
    const again = await app.inject({
      method: 'GET',
      url: '/v1/units/b1-m01-unit-01/audio?accent=uk',
    });
    expect(again.json().url).toContain('.uk.');
  });

  it('visiteur : une unité payante est refusée', async () => {
    const res = await get('b1-m01-unit-02');
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('unit_locked');
  });

  it('apprenant : le texte se débloque après 3 écoutes complètes', async () => {
    const auth = await login('ecoute');
    const listen = (playedMs: number) =>
      app.inject({
        method: 'POST',
        url: '/v1/units/b1-m01-unit-01/listens',
        headers: auth,
        payload: { accent: 'us', playedMs },
      });
    const shadowTooEarly = await app.inject({
      method: 'POST',
      url: '/v1/units/b1-m01-unit-01/steps',
      headers: auth,
      payload: { step: 'shadow' },
    });
    expect(shadowTooEarly.statusCode).toBe(403);

    const duration = unitDetailSchema.parse((await get('b1-m01-unit-01', auth)).json()).audio.us
      .durationMs!;
    expect((await listen(Math.round(duration * 0.5))).json()).toMatchObject({
      counted: false,
      listenCount: 0,
    });
    await listen(duration);
    await listen(duration);
    expect((await listen(duration)).json()).toEqual({
      counted: true,
      listenCount: 3,
      textUnlocked: true,
    });

    const u = unitDetailSchema.parse((await get('b1-m01-unit-01', auth)).json());
    expect(u.textUnlocked).toBe(true);
    expect(u.segments?.[0]?.text).toContain('Karim');
    expect(u.audio.us.words?.length).toBeGreaterThan(100);
    expect(u.progress).toMatchObject({ listenCount: 3, listensRequired: 3, stepsDone: ['listen'] });

    const shadow = await app.inject({
      method: 'POST',
      url: '/v1/units/b1-m01-unit-01/steps',
      headers: auth,
      payload: { step: 'shadow' },
    });
    expect(shadow.json().stepsDone).toEqual(['listen', 'shadow']);
  });

  it('retient l’accent choisi dans le lecteur pour cette unité', async () => {
    const auth = await login('accent');
    await app.inject({
      method: 'PATCH',
      url: '/v1/me',
      headers: auth,
      payload: { preferredAccent: 'us' },
    });
    const res = await app.inject({
      method: 'PATCH',
      url: '/v1/units/b1-m01-unit-01/accent',
      headers: auth,
      payload: { accent: 'uk' },
    });
    expect(res.statusCode).toBe(200);
    expect(unitDetailSchema.parse((await get('b1-m01-unit-01', auth)).json()).accent).toBe('uk');
  });

  it('apprenant : vocabulaire, réponse orale et fin de l’unité', async () => {
    const auth = await login('oral');
    const duration = unitDetailSchema.parse((await get('b1-m01-unit-01', auth)).json()).audio.us
      .durationMs!;
    for (let n = 0; n < 3; n++) {
      await app.inject({
        method: 'POST',
        url: '/v1/units/b1-m01-unit-01/listens',
        headers: auth,
        payload: { accent: 'us', playedMs: duration },
      });
    }
    let u = unitDetailSchema.parse((await get('b1-m01-unit-01', auth)).json());
    expect(u.study?.vocabulary).toHaveLength(15);
    expect(u.study?.grammar?.titleFr).toBeTruthy();
    expect(u.study?.prompts).toHaveLength(4);
    expect(u.progress?.missing).toEqual(['speak']);

    const word = u.study!.vocabulary[0]!;
    const marks = await app.inject({
      method: 'PUT',
      url: `/v1/vocabulary/${word.id}/marks`,
      headers: auth,
      payload: { marks: 3 },
    });
    expect(marks.statusCode).toBe(200);

    const early = await app.inject({
      method: 'POST',
      url: '/v1/units/b1-m01-unit-01/complete',
      headers: auth,
    });
    expect(early.statusCode).toBe(409);
    expect(early.json().error).toMatchObject({ code: 'unit_incomplete', missing: ['speak'] });

    if (storage) {
      const prompt = u.study!.prompts[0]!;
      const rec = await app.inject({
        method: 'POST',
        url: `/v1/units/b1-m01-unit-01/recordings?promptId=${prompt.id}&durationMs=4200&accent=us`,
        headers: { ...auth, 'content-type': 'audio/webm' },
        payload: Buffer.from('faux-audio-webm'),
      });
      expect(rec.statusCode).toBe(201);
      const list = await app.inject({
        method: 'GET',
        url: '/v1/units/b1-m01-unit-01/recordings',
        headers: auth,
      });
      expect(list.json()).toHaveLength(1);
      expect(await (await fetch(list.json()[0].url)).text()).toBe('faux-audio-webm');

      const done = await app.inject({
        method: 'POST',
        url: '/v1/units/b1-m01-unit-01/complete',
        headers: auth,
      });
      expect(done.json()).toMatchObject({ completed: true, missing: [] });
      u = unitDetailSchema.parse((await get('b1-m01-unit-01', auth)).json());
      expect(u.progress?.completedAt).not.toBeNull();
      expect(u.status).toBe('completed');

      const del = await app.inject({
        method: 'DELETE',
        url: `/v1/recordings/${rec.json().id}`,
        headers: auth,
      });
      expect(del.statusCode).toBe(200);
    }
    u = unitDetailSchema.parse((await get('b1-m01-unit-01', auth)).json());
    expect(u.study?.vocabulary[0]?.marks).toBe(3);
  });
});
