/**
 * Palette « Modern Learning » (02/01/2027). Les variantes « Dark » gardent la teinte mais
 * assombrie juste assez pour que le texte atteigne le contraste WCAG AA (4,5:1).
 */
export const colors = {
  /** Texte principal, titres (prune profond). */
  ink: '#3A2A3B',
  /** Accent doux : contours, pastilles, focus (rose). */
  accent: '#E889A6',
  /** Action : fond des boutons et liens (framboise ; blanc dessus = 5,9:1). */
  action: '#B3395F',
  actionHover: '#932D4E',
  /** Réussite : barres de progression. */
  success: '#7CC4A4',
  /** Réussite pour du texte ou un fond sous texte blanc. */
  successDark: '#2A6F50',
  successLight: '#E6F4EC',
  /** Lecture : mot en cours de lecture, focus. */
  highlight: '#FFE3A3',
  highlightLight: '#FFF2D4',
  /** Fond général (rosé très pâle). */
  background: '#FBF5F2',
  /** Cartes, panneaux, fenêtres, menu latéral. */
  white: '#FFFFFF',
  /** Texte secondaire. */
  muted: '#6B5A69',
  /** Séparateurs, contours. */
  border: '#F0E4DF',
  /** Fond secondaire dans une carte (pastilles, lignes, encadrés). */
  surfaceAlt: '#FCF8F6',
  /** Fond des éléments désactivés. */
  disabled: '#F3ECE9',
  /** Menu actif (rose pâle). */
  accentLight: '#FBE3EA',
  /** Erreurs. */
  error: '#B84A4A',
} as const;

export const fonts = {
  heading: "'Fraunces Variable', Georgia, serif",
  body: "'DM Sans Variable', system-ui, sans-serif",
} as const;

export const radius = { sm: 14, md: 18, lg: 24, pill: 999 } as const;

/** Ombre douce des cartes et du menu. */
export const shadow = '0 10px 30px rgb(122 70 90 / 9%)';

/** Variables CSS générées à partir des jetons, pour le web. */
export function cssVariables(): string {
  return Object.entries(colors)
    .map(
      ([name, value]) =>
        `--color-${name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}: ${value};`,
    )
    .concat(
      `--font-heading: ${fonts.heading};`,
      `--font-body: ${fonts.body};`,
      `--shadow: ${shadow};`,
    )
    .join('\n');
}
