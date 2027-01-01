import { createStorage, storageConfigFromEnv } from '@speakloop/storage';
import { fileURLToPath } from 'node:url';
import { createDb } from '../src/client';
import { importContent } from '../src/import/import-content';

/**
 * Usage : pnpm db:import [dossier] [--force-upload]
 * Par défaut : content/ à la racine du dépôt. Les audios présents dans content/audio sont envoyés
 * dans le stockage (variables S3_* du .env) s'ils n'y sont pas déjà.
 */
const args = process.argv.slice(2);
const root =
  args.find((a) => !a.startsWith('--')) ??
  fileURLToPath(new URL('../../../content', import.meta.url));
const config = storageConfigFromEnv();
if (!config)
  console.warn('Stockage non configuré (S3_*) : les fichiers audio ne sont pas envoyés.');
const db = createDb();
try {
  const report = await importContent(db, root, {
    storage: config ? createStorage(config) : undefined,
    forceUpload: args.includes('--force-upload'),
  });
  console.log('Import terminé :', report);
} finally {
  await db.$disconnect();
}
