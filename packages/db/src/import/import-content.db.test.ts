import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, type Db } from '../client';
import { importContent } from './import-content';

const CONTENT = fileURLToPath(new URL('../../../../content', import.meta.url));

// Test d'intégration : ne tourne que si une base est disponible (en local avec `pnpm infra:up`, et en CI).
describe.skipIf(!process.env.DATABASE_URL)('import du contenu en base', () => {
  let db: Db;
  beforeAll(() => {
    db = createDb();
  });
  afterAll(() => db.$disconnect());

  it('importe les modules de B1 et la banque de questions, et peut être relancé sans doublon', async () => {
    const first = await importContent(db, CONTENT);
    expect(first).toEqual({
      levels: 6,
      modules: 3,
      units: 12,
      vocabulary: 135,
      placementQuestions: 72,
      audiosUploaded: 0,
    });
    const vocabBefore = await db.vocabularyItem.findMany({
      select: { id: true },
      orderBy: { id: 'asc' },
    });

    await importContent(db, CONTENT);
    const vocabAfter = await db.vocabularyItem.findMany({
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    // Mêmes identifiants : la progression des apprenants sur ces mots est conservée.
    expect(vocabAfter).toEqual(vocabBefore);
    expect(await db.unitAudio.count()).toBe(24); // 12 unités × 2 accents
    expect(await db.unit.count({ where: { isFree: true } })).toBe(1);
  });
});
