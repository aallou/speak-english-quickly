import { LEVEL_CODES, type LevelCode } from '@speakloop/core';
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createDb } from '../src/client';
import { createCodeBatch, exportBatchCsv } from '../src/codes/codes';

/**
 * Crée un lot de codes d'activation, en attendant l'écran du back-office (étape 14).
 *
 *   pnpm codes:create --levels B1 --count 20 [--name "B1 un an"] [--days 365]
 *                     [--expires 2027-12-31] [--out codes.csv]
 *
 * --days : durée du droit après saisie (sans limite si absent).
 * --expires : date limite pour saisir le code (sans limite si absent).
 */
const { values } = parseArgs({
  options: {
    levels: { type: 'string' },
    count: { type: 'string', default: '10' },
    name: { type: 'string' },
    days: { type: 'string' },
    expires: { type: 'string' },
    out: { type: 'string' },
  },
});
const levels = (values.levels ?? '').split(',').map((l) => l.trim().toUpperCase()) as LevelCode[];
if (!levels.length || levels.some((l) => !(LEVEL_CODES as readonly string[]).includes(l))) {
  console.error(`--levels attend un ou plusieurs niveaux parmi ${LEVEL_CODES.join(', ')}`);
  process.exit(1);
}
const db = createDb();
try {
  const batch = await createCodeBatch(db, {
    offer: {
      name: values.name ?? `Niveau ${levels.join(' + ')}`,
      levels,
      durationDays: values.days ? Number(values.days) : null,
    },
    count: Number(values.count),
    expiresAt: values.expires ? new Date(`${values.expires}T23:59:59Z`) : null,
  });
  const csv = await exportBatchCsv(db, batch.batchId);
  if (values.out) {
    writeFileSync(values.out, csv);
    console.error(`${batch.codes.length} codes créés (lot ${batch.batchId}) → ${values.out}`);
  } else {
    process.stdout.write(csv);
  }
} finally {
  await db.$disconnect();
}
