import { describe, expect, it } from 'vitest';
import { en } from './en';
import { fr } from './fr';
import { t } from './index';

describe('i18n', () => {
  it('traduit et remplace les variables', () => {
    expect(t('fr', 'level.units', { count: 36 })).toBe('36 unités');
    expect(t('en', 'level.units', { count: 36 })).toBe('36 units');
  });

  it('a les mêmes clés en français et en anglais', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
  });
});
