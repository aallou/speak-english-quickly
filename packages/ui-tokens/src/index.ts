/**
 * Palette « Modern Learning » (02/01/2027). Les variantes « Dark » gardent la teinte mais
 * assombrie juste assez pour que le texte atteigne le contraste WCAG AA (4,5:1).
 */
export const colors = {
  /** Primary : navigation, titres, texte principal. */
  navy: '#263B5A',
  /** Action : accents (contours, pastilles, focus). */
  coral: '#F4775B',
  /** Action : fond des boutons (blanc sur #F4775B = 2,8:1, insuffisant). */
  coralDark: '#B25642',
  coralDarker: '#994A39',
  /** Success : barres de progression, réussite. */
  mint: '#45B88A',
  /** Success pour du texte ou un fond sous texte blanc. */
  mintDark: '#2D795B',
  mintLight: '#E6F6EF',
  /** Reading : mot en cours de lecture, focus. */
  yellow: '#FFE69A',
  yellowLight: '#FFF6DA',
  /** Fond général. */
  background: '#FFFDF8',
  /** Cartes, panneaux, fenêtres. */
  white: '#FFFFFF',
  /** Texte secondaire (#788495 assombri : 3,7:1 → 4,7:1 sur les fonds clairs). */
  slate: '#636D7B',
  /** Séparateurs, contours. */
  border: '#E8EBF0',
  /** Fond secondaire dans une carte (pastilles, lignes, encadrés). */
  surfaceAlt: '#F3F5F8',
  /** Fond des éléments désactivés. */
  disabled: '#F1F3F6',
  /** Erreurs (#DC6464 assombri pour le texte). */
  error: '#BD5555',
} as const;

export const fonts = {
  heading: "'Plus Jakarta Sans', system-ui, sans-serif",
  body: 'Inter, system-ui, sans-serif',
} as const;

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

/** Variables CSS générées à partir des jetons, pour le web. */
export function cssVariables(): string {
  return Object.entries(colors)
    .map(
      ([name, value]) =>
        `--color-${name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}: ${value};`,
    )
    .join('\n');
}
