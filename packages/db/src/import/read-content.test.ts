import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { readContent } from './read-content';

const CONTENT = fileURLToPath(new URL('../../../../content', import.meta.url));

describe('contenu du dépôt', () => {
  it('se lit et respecte le format (unités, mots présents dans le texte, test de positionnement)', async () => {
    const { units, placement } = await readContent(CONTENT);
    expect(units.map((u) => u.id)).toEqual([
      'b1-m01-review-01',
      'b1-m01-unit-01',
      'b1-m01-unit-02',
      'b1-m01-unit-03',
      'b1-m02-review-01',
      'b1-m02-unit-01',
      'b1-m02-unit-02',
      'b1-m02-unit-03',
      'b1-m03-review-01',
      'b1-m03-unit-01',
      'b1-m03-unit-02',
      'b1-m03-unit-03',
    ]);
    expect(units.every((u) => u.audio.us && u.audio.uk)).toBe(true);
    expect(placement?.questions).toHaveLength(72);
  });
});
