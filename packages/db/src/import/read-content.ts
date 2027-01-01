import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  placementFileSchema,
  unitFileSchema,
  type PlacementFile,
  type UnitFile,
} from './content-schema';

export interface ContentBundle {
  units: UnitFile[];
  placement: PlacementFile | null;
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, 'utf8'));
}

/** Lit et valide tout le dossier `content/` : niveaux (a2, b1…), modules, puis test de positionnement. */
export async function readContent(root: string): Promise<ContentBundle> {
  const units: UnitFile[] = [];
  const entries = await readdir(root, { withFileTypes: true });
  for (const level of entries.filter((e) => e.isDirectory() && /^[abc][12]/.test(e.name))) {
    const levelDir = join(root, level.name);
    for (const mod of (await readdir(levelDir)).filter((n) => n.startsWith('module-')).sort()) {
      for (const file of (await readdir(join(levelDir, mod)))
        .filter((n) => n.endsWith('.json'))
        .sort()) {
        const path = join(levelDir, mod, file);
        const parsed = unitFileSchema.safeParse(await readJson(path));
        if (!parsed.success) throw new Error(`${path} invalide : ${parsed.error.message}`);
        units.push(parsed.data);
      }
    }
  }
  let placement: PlacementFile | null = null;
  const placementPath = join(root, 'placement', 'questions.json');
  if (entries.some((e) => e.name === 'placement')) {
    const parsed = placementFileSchema.safeParse(await readJson(placementPath));
    if (!parsed.success) throw new Error(`${placementPath} invalide : ${parsed.error.message}`);
    placement = parsed.data;
  }
  return { units, placement };
}
