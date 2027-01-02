import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, type Db } from '../client';
import { importContent } from './import-content';
import { readContent } from './read-content';

const CONTENT = fileURLToPath(new URL('../../../../content', import.meta.url));

// Test d'intégration : ne tourne que si une base est disponible (en local avec `pnpm infra:up`, et en CI).
describe.skipIf(!process.env.DATABASE_URL)('import du contenu en base', () => {
  let db: Db;
  beforeAll(() => {
    db = createDb();
  });
  afterAll(() => db.$disconnect());

  it('importe tous les modules et la banque de questions, et peut être relancé sans doublon', async () => {
    // Attendus calculés à partir des fichiers : le test suit l'ajout de nouveaux niveaux.
    const { units, placement } = await readContent(CONTENT);
    const modules = new Set(units.map((u) => `${u.level}-${u.module}`)).size;
    const vocabulary = units.reduce((n, u) => n + (u.vocabulary?.length ?? 0), 0);

    const first = await importContent(db, CONTENT);
    expect(first).toEqual({
      levels: 6,
      modules,
      units: units.length,
      vocabulary,
      placementQuestions: placement?.questions.length ?? 0,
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
    // Un audio par accent (filtré sur les unités du dépôt : une base locale peut en contenir d'autres).
    const slugs = units.map((u) => u.id);
    expect(await db.unitAudio.count({ where: { unit: { slug: { in: slugs } } } })).toBe(
      units.length * 2,
    );
    // Une unité gratuite par niveau présent dans le dépôt (règle freeUnitsPerLevel).
    const levelsWithContent = new Set(units.map((u) => u.level)).size;
    expect(await db.unit.count({ where: { isFree: true, slug: { in: slugs } } })).toBe(
      levelsWithContent,
    );
  }, 120_000); // l'import de tous les niveaux, lancé deux fois, dépasse le délai par défaut
});
