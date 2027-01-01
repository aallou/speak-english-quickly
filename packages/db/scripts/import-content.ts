import { fileURLToPath } from 'node:url';
import { createDb } from '../src/client';
import { importContent } from '../src/import/import-content';

/** Usage : pnpm --filter @speakloop/db import:content [dossier] (par défaut : content/ à la racine du dépôt). */
const root = process.argv[2] ?? fileURLToPath(new URL('../../../content', import.meta.url));
const db = createDb();
try {
  const report = await importContent(db, root);
  console.log('Import terminé :', report);
} finally {
  await db.$disconnect();
}
