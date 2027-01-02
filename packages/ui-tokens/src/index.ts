/** Palette validée le 01/01/2027 (cahier des besoins, §14.2). */
export const colors = {
  petrol: '#193B45',
  terracotta: '#D97757',
  terracottaDark: '#A9583C',
  terracottaDarker: '#8C4530',
  sage: '#789B83',
  sageDark: '#52705C',
  champagne: '#F3DFA2',
  beige: '#F7F4EE',
  muted: '#4D6470',
  white: '#FFFFFF',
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
