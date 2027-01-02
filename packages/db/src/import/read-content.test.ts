import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readContent } from './read-content';

const CONTENT = fileURLToPath(new URL('../../../../content', import.meta.url));

// Le contenu grandit niveau par niveau : le test vérifie la structure, pas une liste figée.
describe('contenu du dépôt', () => {
  it('se lit et respecte le format (unités, mots présents dans le texte, test de positionnement)', async () => {
    const { units, placement } = await readContent(CONTENT);
    expect(units.length).toBeGreaterThan(0);

    // Identifiants uniques et cohérents avec le niveau, le module et le numéro de chaque fichier (une seule révision par module).
    const ids = units.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const u of units) {
      const slug = u.level.toLowerCase().replace('+', 'p');
      const mod = String(u.module).padStart(2, '0');
      const num = String(u.number).padStart(2, '0');
      expect(u.id).toBe(`${slug}-m${mod}-` + (u.kind === 'review' ? 'review-01' : `unit-${num}`));
    }

    // Chaque module compte 3 unités et 1 révision.
    const modules = new Map<string, { standard: number; review: number }>();
    for (const u of units) {
      const key = `${u.level}-${u.module}`;
      const m = modules.get(key) ?? { standard: 0, review: 0 };
      m[u.kind] += 1;
      modules.set(key, m);
    }
    for (const [key, m] of modules) expect({ key, ...m }).toEqual({ key, standard: 3, review: 1 });

    // B1 module 1 reste le point d'entrée du catalogue.
    expect(ids).toContain('b1-m01-unit-01');
    expect(units.every((u) => u.audio.us && u.audio.uk)).toBe(true);
    expect(placement?.questions).toHaveLength(72);
  });
});
